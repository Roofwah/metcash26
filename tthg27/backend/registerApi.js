'use strict';

const path = require('path');
const express = require('express');
const fs = require('fs');
const { initTthg27Schema } = require('./initSchema');
const { DB_SCHEMA } = require('./db');
const {
  CONFERENCE,
  MIN_ORDER_EX_GST_AUD,
  DROP_MONTHS,
  ORDER_CHANNEL,
} = require('./conference');
const { getOfferRows, reloadOffers, warmOffersOnStartup } = require('./offersStore');
const { buildOffersList, buildOfferDetail } = require('./lib/offersAggregate');
const { resolveOffersCsvPath } = require('./lib/offersPath');
const { saveTthg27Order } = require('./saveOrder');
const {
  warmStoresOnStartup,
  reloadStores,
  getStoreByNumber,
  listStates,
  listSuburbs,
  listAccountsInSuburb,
  storeCount,
  padStoreNumber,
  isGeoStoresEnabled,
} = require('./storesStore');
const { resolveStoresCsvPath } = require('./lib/storesPath');
const { isDatabaseConfigured } = require('./lib/databaseUrl');
const { registerReportingRoutes } = require('./lib/reporting');
const { sendTthg27OrderConfirmationEmail, normalizeEmail } = require('./lib/orderEmail');

const DEFAULT_PREFIX = '/api/tthg27';

async function registerTthg27Api(app, options = {}) {
  const apiPrefix = options.apiPrefix || DEFAULT_PREFIX;
  const requireAuth = options.requireAuth || null;
  const skipDbInit = options.skipDbInit === true || process.env.TTHG27_SKIP_DB_INIT === 'true';

  if (isDatabaseConfigured() && !skipDbInit) {
    await initTthg27Schema();
  }

  if (options.warmOffers !== false) {
    await warmOffersOnStartup();
  }
  if (options.warmStores !== false) {
    await warmStoresOnStartup();
  }

  const assetsDir = path.join(__dirname, '..', 'assets');
  if (fs.existsSync(assetsDir)) {
    app.use('/tthg27/assets', express.static(assetsDir, { maxAge: '1h', index: false }));
  }

  const ipadBuild = path.join(__dirname, '..', 'ipad', 'frontend', 'build');
  if (fs.existsSync(path.join(ipadBuild, 'index.html'))) {
    app.use('/tthg27/ipad', express.static(ipadBuild, { index: false }));
    app.get(['/tthg27/ipad', /^\/tthg27\/ipad\/.+/], (_req, res) => {
      res.sendFile(path.join(ipadBuild, 'index.html'));
    });
    app.get(['/tthg27', '/tthg27/'], (_req, res) => res.redirect(302, '/tthg27/ipad/'));
  }

  app.get(`${apiPrefix}/healthz`, (_req, res) => {
    res.json({
      ok: true,
      service: 'tthg27',
      schema: DB_SCHEMA,
      conference: CONFERENCE,
      rules: {
        minOrderExGst: MIN_ORDER_EX_GST_AUD,
        dropMonths: DROP_MONTHS,
        orderChannels: ORDER_CHANNEL,
      },
      phase: 5,
      databaseConfigured: isDatabaseConfigured(),
      databaseEnv: process.env.DATABASE_URL
        ? 'DATABASE_URL'
        : (process.env.TTHG27_DATABASE_URL ? 'TTHG27_DATABASE_URL' : null),
      offersCsv: resolveOffersCsvPath(),
    });
  });

  app.get(`${apiPrefix}/status`, async (_req, res) => {
    const rows = await getOfferRows();
    const offerKeys = [...new Set(rows.map((r) => r.OFFER).filter(Boolean))];
    res.json({
      ok: true,
      phase: 3,
      offerLineCount: rows.length,
      offerGroupCount: offerKeys.length,
      ipadBuild: fs.existsSync(path.join(ipadBuild, 'index.html')),
    });
  });

  app.get(`${apiPrefix}/store/:storeNumber`, (req, res) => {
    const id = String(req.params.storeNumber || '').trim();
    if (!id) {
      return res.status(400).json({ error: 'Invalid store identifier' });
    }
    const store = getStoreByNumber(id);
    if (!store) {
      return res.status(404).json({ error: 'Store not found' });
    }
    return res.json(store);
  });

  app.get(`${apiPrefix}/stores/states`, (_req, res) => {
    if (!isGeoStoresEnabled()) {
      return res.status(404).json({ error: 'Geo store lookup not available' });
    }
    return res.json(listStates());
  });

  app.get(`${apiPrefix}/stores/suburbs`, (req, res) => {
    const state = String(req.query.state || '').trim();
    if (!state) return res.status(400).json({ error: 'state is required' });
    if (!isGeoStoresEnabled()) {
      return res.status(404).json({ error: 'Geo store lookup not available' });
    }
    return res.json(listSuburbs(state));
  });

  app.get(`${apiPrefix}/stores/accounts`, (req, res) => {
    const state = String(req.query.state || '').trim();
    const suburb = String(req.query.suburb || '').trim();
    if (!state || !suburb) {
      return res.status(400).json({ error: 'state and suburb are required' });
    }
    if (!isGeoStoresEnabled()) {
      return res.status(404).json({ error: 'Geo store lookup not available' });
    }
    return res.json(listAccountsInSuburb(state, suburb));
  });

  app.get(`${apiPrefix}/stores/status`, (_req, res) => {
    res.json({
      ok: true,
      count: storeCount(),
      geoLookup: isGeoStoresEnabled(),
      csv: resolveStoresCsvPath(),
      note: 'Dev: ihg26stores.csv until Energizer TTHG master (E-01)',
    });
  });

  const reloadStoresHandler = async (_req, res) => {
    try {
      const result = await reloadStores();
      res.json({ success: true, ...result });
    } catch (err) {
      res.status(500).json({ success: false, error: err.message });
    }
  };
  if (requireAuth) {
    app.post(`${apiPrefix}/reload-stores`, requireAuth, reloadStoresHandler);
  } else {
    app.post(`${apiPrefix}/reload-stores`, reloadStoresHandler);
  }

  app.get(`${apiPrefix}/offers`, async (_req, res) => {
    try {
      const rows = await getOfferRows();
      res.json(buildOffersList(rows));
    } catch (err) {
      console.error('TTHG27 GET offers failed:', err);
      res.status(500).json({ error: 'Failed to fetch offers' });
    }
  });

  app.get(`${apiPrefix}/offers/:offerId`, async (req, res) => {
    try {
      const rows = await getOfferRows();
      const detail = buildOfferDetail(req.params.offerId, rows);
      if (!detail) return res.status(404).json({ error: 'Offer not found' });
      res.json(detail);
    } catch (err) {
      console.error('TTHG27 GET offer detail failed:', err);
      res.status(500).json({ error: 'Failed to fetch offer details' });
    }
  });

  const reloadHandler = async (_req, res) => {
    try {
      const result = await reloadOffers();
      res.json({ success: true, ...result });
    } catch (err) {
      console.error('TTHG27 reload offers failed:', err);
      res.status(500).json({ success: false, error: err.message });
    }
  };

  if (requireAuth) {
    app.post(`${apiPrefix}/reload-offers`, requireAuth, reloadHandler);
  } else {
    app.post(`${apiPrefix}/reload-offers`, reloadHandler);
  }

  registerReportingRoutes(app, apiPrefix, requireAuth);

  const saveOrderHandler = async (req, res) => {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({
        error: 'Order storage unavailable. Set DATABASE_URL (same as Metcash) and run schema:init for tthg27.',
      });
    }
    try {
      const body = req.body || {};
      const result = await saveTthg27Order(body);
      const authEmail = normalizeEmail(req.auth?.email || '');
      try {
        const mailResult = await sendTthg27OrderConfirmationEmail({
          orderId: result.orderId,
          body,
          authEmail,
        });
        if (mailResult?.skipped) {
          console.warn(
            `TTHG27 order #${result.orderId} saved but confirmation email skipped (${mailResult.reason || 'unknown'}).`,
          );
        }
      } catch (mailErr) {
        console.error('TTHG27 order email send failed:', mailErr.message || mailErr);
      }
      res.json({
        success: true,
        ok: true,
        orderId: result.orderId,
        createdAt: result.createdAt,
        message: 'Order saved.',
      });
    } catch (err) {
      const status = err.status || 500;
      res.status(status).json({
        error: err.message || 'Failed to save order',
        details: err.details,
      });
    }
  };

  if (requireAuth) {
    app.post(`${apiPrefix}/save-order`, requireAuth, saveOrderHandler);
  } else {
    app.post(`${apiPrefix}/save-order`, saveOrderHandler);
  }

  return { ok: true, apiPrefix, schema: DB_SCHEMA, phase: 5 };
}

const API_PREFIX = DEFAULT_PREFIX;

module.exports = { registerTthg27Api, API_PREFIX };