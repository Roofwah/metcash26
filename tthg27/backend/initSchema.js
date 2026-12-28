const { pool, ensureDbSchema, DB_SCHEMA } = require('./db');

/**
 * TTHG27 tables live only in schema `tthg27` — no writes to Metcash `public` order data.
 */
async function initTthg27Schema() {
  await ensureDbSchema();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS stores (
      store_id    TEXT PRIMARY KEY,
      store_name  TEXT NOT NULL,
      banner      TEXT,
      state       TEXT,
      suburb      TEXT,
      postcode    TEXT,
      metadata    JSONB,
      updated_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS offers (
      id SERIAL PRIMARY KEY,
      offer_key TEXT NOT NULL,
      offer_group TEXT,
      offer_tier TEXT,
      drop_months TEXT,
      order_deadline TEXT,
      min_order_value_ex_gst NUMERIC,
      brand TEXT,
      range_name TEXT,
      energizer_order_code TEXT,
      hth_code TEXT,
      product_code TEXT,
      description TEXT,
      reg_charge_back_cost NUMERIC,
      expo_charge_back_cost NUMERIC,
      save_pct TEXT,
      srp_promo_rrp NUMERIC,
      gm_dollars TEXT,
      gm_pct TEXT,
      qty_type TEXT,
      qty INTEGER,
      reg_total_cost NUMERIC,
      expo_total_cost NUMERIC,
      raw_row JSONB,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(
    `CREATE UNIQUE INDEX IF NOT EXISTS idx_tthg_offers_key ON offers (offer_key, energizer_order_code, description)`,
  );

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id               SERIAL PRIMARY KEY,
      store_number     TEXT NOT NULL,
      store_name       TEXT NOT NULL,
      banner           TEXT,
      user_name        TEXT NOT NULL,
      position         TEXT,
      purchase_order   TEXT,
      email            TEXT,
      total_value      NUMERIC NOT NULL,
      store_code       TEXT,
      rep_email        TEXT,
      order_channel    TEXT NOT NULL DEFAULT 'tthg27_ipad',
      reporting_channel TEXT,
      entered_store_no TEXT,
      entered_store_name TEXT,
      store_state      TEXT,
      store_suburb     TEXT,
      store_postcode   TEXT,
      is_temp_store    BOOLEAN NOT NULL DEFAULT false,
      created_at       TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT tthg_orders_channel_check
        CHECK (order_channel IN ('tthg27_ipad', 'tthg27_kiosk'))
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS order_items (
      id          SERIAL PRIMARY KEY,
      order_id    INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      offer_id    TEXT,
      offer_tier  TEXT,
      quantity    INTEGER NOT NULL DEFAULT 1,
      description TEXT,
      cost        NUMERIC,
      drop_month  TEXT
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS project_meta (
      key         TEXT PRIMARY KEY,
      value       TEXT,
      updated_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await pool.query(
    `INSERT INTO project_meta (key, value) VALUES ('schema_version', '1')
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
  );

  console.log(`TTHG27 schema initialized: ${DB_SCHEMA}`);
}

module.exports = { initTthg27Schema };