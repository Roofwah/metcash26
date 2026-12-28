'use strict';

const fs = require('fs');
const csv = require('csv-parser');
const { pool } = require('./db');
const { cleanKeys } = require('./lib/csvUtils');
const { resolveOffersCsvPath } = require('./lib/offersPath');

function parseNum(value) {
  const n = parseFloat(String(value || '').replace(/[,$]/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

function parseIntQty(value) {
  const n = parseInt(String(value || '').trim(), 10);
  return Number.isFinite(n) ? n : null;
}

function mapRowToRecord(row) {
  const trim = (v) => String(v ?? '').trim();
  return {
    offer_key: trim(row.OFFER),
    offer_group: trim(row['Offer Group']),
    offer_tier: trim(row['Offer Tier']),
    drop_months: trim(row['Drop Months']),
    order_deadline: trim(row['Order Deadline']),
    min_order_value_ex_gst: parseNum(row['Min Order Value (ex GST)']),
    brand: trim(row.Brand),
    range_name: trim(row.Range),
    energizer_order_code: trim(row['Energizer Order Code']),
    hth_code: trim(row['HTH Code']),
    product_code: trim(row.Code),
    description: trim(row.Description),
    reg_charge_back_cost: parseNum(row['Reg Charge Back Cost']),
    expo_charge_back_cost: parseNum(row['Expo Charge Back Cost']),
    save_pct: trim(row.Save),
    srp_promo_rrp: parseNum(row['SRP / Promo RRP']),
    gm_dollars: trim(row['$ GM']),
    gm_pct: trim(row['% GM']),
    qty_type: trim(row['Qty Type']),
    qty: parseIntQty(row.Qty),
    reg_total_cost: parseNum(row['Reg Total Cost']),
    expo_total_cost: parseNum(row['Expo Total Cost']),
    raw_row: row,
  };
}

function readOffersCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    const results = [];
    fs.createReadStream(filePath, { encoding: 'utf8' })
      .pipe(csv())
      .on('data', (data) => results.push(cleanKeys(data)))
      .on('end', () => resolve(results))
      .on('error', reject);
  });
}

async function loadOffersCsvToDatabase(filePath) {
  const csvPath = filePath || resolveOffersCsvPath();
  if (!csvPath) {
    throw new Error('offers.csv not found — set TTHG27_OFFERS_CSV or add data/offers.csv');
  }

  const rows = await readOffersCsvFile(csvPath);
  if (rows.length === 0) {
    console.warn('TTHG27 offers CSV is empty:', csvPath);
    return { count: 0, path: csvPath };
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM offers');
    const insertSql = `
      INSERT INTO offers (
        offer_key, offer_group, offer_tier, drop_months, order_deadline,
        min_order_value_ex_gst, brand, range_name, energizer_order_code, hth_code,
        product_code, description, reg_charge_back_cost, expo_charge_back_cost,
        save_pct, srp_promo_rrp, gm_dollars, gm_pct, qty_type, qty,
        reg_total_cost, expo_total_cost, raw_row
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
      )
    `;

    for (const row of rows) {
      const rec = mapRowToRecord(row);
      await client.query(insertSql, [
        rec.offer_key,
        rec.offer_group,
        rec.offer_tier,
        rec.drop_months,
        rec.order_deadline,
        rec.min_order_value_ex_gst,
        rec.brand,
        rec.range_name,
        rec.energizer_order_code,
        rec.hth_code,
        rec.product_code,
        rec.description,
        rec.reg_charge_back_cost,
        rec.expo_charge_back_cost,
        rec.save_pct,
        rec.srp_promo_rrp,
        rec.gm_dollars,
        rec.gm_pct,
        rec.qty_type,
        rec.qty,
        rec.reg_total_cost,
        rec.expo_total_cost,
        JSON.stringify(rec.raw_row),
      ]);
    }

    await client.query(
      `INSERT INTO project_meta (key, value, updated_at)
       VALUES ('offers_csv_loaded', $1, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [csvPath],
    );

    await client.query('COMMIT');
    console.log(`TTHG27 loaded ${rows.length} offer lines from ${csvPath}`);
    return { count: rows.length, path: csvPath, offerKeys: [...new Set(rows.map((r) => r.OFFER))] };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  readOffersCsvFile,
  loadOffersCsvToDatabase,
  resolveOffersCsvPath,
};