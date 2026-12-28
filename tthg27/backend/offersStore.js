'use strict';

const { pool } = require('./db');
const {
  readOffersCsvFile,
  loadOffersCsvToDatabase,
  resolveOffersCsvPath,
} = require('./loadOffersCsv');

let csvMemoryCache = null;

async function loadOfferRowsFromDatabase() {
  const { rows } = await pool.query(
    `SELECT raw_row FROM offers ORDER BY offer_key, offer_tier, id`,
  );
  return rows.map((r) => (typeof r.raw_row === 'object' ? r.raw_row : JSON.parse(r.raw_row)));
}

async function getOfferRows() {
  if (process.env.DATABASE_URL) {
    const dbRows = await loadOfferRowsFromDatabase();
    if (dbRows.length > 0) return dbRows;
  }

  if (!csvMemoryCache) {
    const csvPath = resolveOffersCsvPath();
    if (!csvPath) return [];
    csvMemoryCache = await readOffersCsvFile(csvPath);
  }
  return csvMemoryCache;
}

async function reloadOffers() {
  const csvPath = resolveOffersCsvPath();
  if (process.env.DATABASE_URL) {
    const result = await loadOffersCsvToDatabase(csvPath);
    csvMemoryCache = null;
    return result;
  }
  if (!csvPath) {
    throw new Error('offers.csv not found');
  }
  csvMemoryCache = await readOffersCsvFile(csvPath);
  return {
    count: csvMemoryCache.length,
    path: csvPath,
    offerKeys: [...new Set(csvMemoryCache.map((r) => r.OFFER))],
  };
}

async function warmOffersOnStartup() {
  if (process.env.TTHG27_SKIP_OFFERS_LOAD === 'true') return null;
  try {
    return await reloadOffers();
  } catch (err) {
    console.error('TTHG27 offers warm load failed:', err.message || err);
    return null;
  }
}

module.exports = { getOfferRows, reloadOffers, warmOffersOnStartup };