'use strict';

const { pool } = require('./db');
const { ORDER_CHANNEL, MIN_ORDER_EX_GST_AUD } = require('./conference');
const { normalizeDropMonth } = require('./lib/dropMonths');

function parseMoney(value) {
  const n = parseFloat(String(value ?? '').replace(/[,$]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function totalsByDropMonth(items) {
  const totals = {};
  for (const item of items || []) {
    const unit = parseMoney(item.cost);
    const qty = Math.max(0, Number(item.quantity) || 0);
    const months = Array.isArray(item.dropMonths) ? item.dropMonths : [];
    for (let i = 0; i < qty; i += 1) {
      const m = normalizeDropMonth(months[i] || months[0]);
      totals[m] = (totals[m] || 0) + unit;
    }
  }
  return totals;
}

async function saveTthg27Order(body) {
  const items = Array.isArray(body.items) ? body.items : [];
  const byMonth = totalsByDropMonth(items);
  const failing = Object.entries(byMonth).filter(([, v]) => v < MIN_ORDER_EX_GST_AUD);
  if (failing.length > 0) {
    const err = new Error(
      `Minimum $${MIN_ORDER_EX_GST_AUD} ex GST per delivery month not met`,
    );
    err.status = 400;
    err.details = { byMonth, failing };
    throw err;
  }

  const channel = body.orderChannel === ORDER_CHANNEL.KIOSK ? ORDER_CHANNEL.KIOSK : ORDER_CHANNEL.IPAD;
  const totalValue = parseMoney(body.totalValue) ||
    items.reduce((s, it) => s + parseMoney(it.cost) * (Number(it.quantity) || 0), 0);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const orderRes = await client.query(
      `INSERT INTO orders (
        store_number, store_name, banner, user_name, position, purchase_order, email,
        total_value, store_code, rep_email, order_channel,
        entered_store_no, entered_store_name, store_state, store_suburb, store_postcode, is_temp_store
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      RETURNING id, created_at`,
      [
        String(body.storeNumber || '').trim(),
        String(body.storeName || '').trim(),
        String(body.banner || '').trim(),
        String(body.userName || '').trim(),
        String(body.position || '').trim(),
        String(body.purchaseOrder || '').trim(),
        String(body.email || '').trim(),
        totalValue,
        String(body.storeCode || '').trim() || null,
        String(body.repEmail || '').trim() || null,
        channel,
        String(body.enteredStoreNo || '').trim() || null,
        String(body.enteredStoreName || '').trim() || null,
        String(body.storeState || '').trim() || null,
        String(body.storeSuburb || '').trim() || null,
        String(body.storePostcode || '').trim() || null,
        Boolean(body.isTempStore),
      ],
    );
    const orderId = orderRes.rows[0].id;

    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity) || 1);
      const months = Array.isArray(item.dropMonths) ? item.dropMonths : [];
      for (let u = 0; u < qty; u += 1) {
        await client.query(
          `INSERT INTO order_items (order_id, offer_id, offer_tier, quantity, description, cost, drop_month)
           VALUES ($1,$2,$3,1,$4,$5,$6)`,
          [
            orderId,
            String(item.offerId || '').trim() || null,
            String(item.offerTier || '').trim() || null,
            String(item.description || '').trim() || null,
            parseMoney(item.cost),
            normalizeDropMonth(months[u] || months[0]),
          ],
        );
      }
    }

    await client.query('COMMIT');
    return { ok: true, orderId, createdAt: orderRes.rows[0].created_at };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = { saveTthg27Order };