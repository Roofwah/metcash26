'use strict';

const { pool } = require('../db');
const { isDatabaseConfigured } = require('./databaseUrl');

const EXPO_DROP_YEAR = 2027;

const ORDER_STATE_EXPR = `COALESCE(NULLIF(TRIM(o.store_state), ''), 'Unknown')`;

function emptyTargetBucket() {
  return { actual: 0, target: 0, pct: 0, gap: 0 };
}

function dbUnavailable(_req, res) {
  return res.status(503).json({
    error: 'TTHG order database not configured. Set DATABASE_URL (shared with Metcash; schema tthg27).',
  });
}

function registerReportingRoutes(app, apiPrefix, requireAuth) {
  const route = (path, handler) => {
    if (requireAuth) app.get(path, requireAuth, handler);
    else app.get(path, handler);
  };

  route(`${apiPrefix}/orders-by-store-summary`, ordersByStoreSummaryHandler);
  route(`${apiPrefix}/dashboard`, dashboardHandler);
  route(`${apiPrefix}/dashboard/charts`, dashboardChartsHandler);
  route(`${apiPrefix}/dashboard/csv`, dashboardCsvHandler);
  route(`${apiPrefix}/dashboard/sales25-vs-orders`, sales25StubHandler);
  route(`${apiPrefix}/dashboard/target-vs-orders`, targetStubHandler);
}

async function ordersByStoreSummaryHandler(req, res) {
  if (!isDatabaseConfigured()) return dbUnavailable(req, res);
  try {
    const storeId = String(req.query.storeId || '').trim();
    const storeName = String(req.query.storeName || '').trim();
    if (!storeId && !storeName) {
      return res.status(400).json({ error: 'storeId or storeName required' });
    }
    const useStoreId = !!storeId;
    const whereSql = useStoreId
      ? `NULLIF(TRIM(COALESCE(store_code, '')), '') = $1`
      : `LOWER(TRIM(COALESCE(store_name, ''))) = LOWER(TRIM($1))`;
    const needle = useStoreId ? storeId : storeName;

    const { rows: summaryRows } = await pool.query(
      `SELECT
         COUNT(*)::int AS order_count,
         COALESCE(SUM(total_value), 0)::numeric::float8 AS total_value,
         MAX(created_at) AS last_order_at
       FROM orders
       WHERE ${whereSql}`,
      [needle],
    );
    const summary = summaryRows[0] || { order_count: 0, total_value: 0, last_order_at: null };
    const orderCount = Number(summary.order_count) || 0;
    if (orderCount <= 0) {
      return res.json({
        hasOrders: false,
        orderCount: 0,
        totalValue: 0,
        lastOrderAt: null,
        lineSummary: [],
        recent: [],
      });
    }

    const { rows: recentRows } = await pool.query(
      `SELECT id, store_name, user_name, total_value::numeric::float8 AS total_value, created_at
       FROM orders
       WHERE ${whereSql}
       ORDER BY created_at DESC
       LIMIT 10`,
      [needle],
    );

    const orderIds = recentRows.map((r) => Number(r.id)).filter((n) => Number.isFinite(n));
    let itemsByOrder = new Map();
    const itemGroupMap = new Map();
    if (orderIds.length > 0) {
      const { rows: itemRows } = await pool.query(
        `SELECT order_id, description, drop_month
         FROM order_items
         WHERE order_id = ANY($1::int[])
         ORDER BY order_id DESC, id ASC`,
        [orderIds],
      );
      const cleanDesc = (raw) => {
        const s = String(raw || '').trim();
        if (!s) return s;
        const norm = (v) =>
          String(v || '')
            .normalize('NFKC')
            .toLowerCase()
            .replace(/[\u2013\u2014]/g, '-')
            .replace(/[^a-z0-9]/g, '');
        const nStore = String(storeName || '').trim().toLowerCase();
        if (nStore) {
          const m = s.match(/^(.*?)(?:\s+[—–-]\s+)(.+)$/u);
          if (m && norm(m[2]) === norm(nStore)) {
            return String(m[1] || '').trim();
          }
        }
        return s.replace(/\s+[—–-]\s+.+$/u, '').trim();
      };
      itemsByOrder = itemRows.reduce((acc, row) => {
        const oid = Number(row.order_id);
        const arr = acc.get(oid) || [];
        const description = cleanDesc(row.description);
        const dropMonth = String(row.drop_month || '').trim();
        const existing = arr.find((x) => x.description === description && x.dropMonth === dropMonth);
        if (existing) {
          existing.quantity += 1;
        } else {
          arr.push({ description, dropMonth, quantity: 1 });
        }
        acc.set(oid, arr);
        const byItem = itemGroupMap.get(description) || {
          description,
          totalQuantity: 0,
          drops: new Map(),
        };
        byItem.totalQuantity += 1;
        const curDropQty = Number(byItem.drops.get(dropMonth) || 0);
        byItem.drops.set(dropMonth, curDropQty + 1);
        itemGroupMap.set(description, byItem);
        return acc;
      }, new Map());
    }

    const monthOrder = new Map(
      [
        'january', 'february', 'march', 'april', 'may', 'june',
        'july', 'august', 'september', 'october', 'november', 'december',
      ].map((m, i) => [m, i + 1]),
    );
    const monthRank = (m) => monthOrder.get(String(m || '').trim().toLowerCase()) || 99;

    const lineSummary = Array.from(itemGroupMap.values())
      .map((group) => ({
        description: group.description,
        totalQuantity: group.totalQuantity,
        drops: Array.from(group.drops.entries())
          .map(([dropMonth, quantity]) => ({ dropMonth, quantity }))
          .sort((a, b) => {
            const ar = monthRank(a.dropMonth);
            const br = monthRank(b.dropMonth);
            if (ar !== br) return ar - br;
            return String(a.dropMonth).localeCompare(String(b.dropMonth));
          }),
      }))
      .sort((a, b) => a.description.localeCompare(b.description));

    return res.json({
      hasOrders: true,
      orderCount,
      totalValue: Number(summary.total_value) || 0,
      lastOrderAt: summary.last_order_at || null,
      lineSummary,
      recent: recentRows.map((row) => ({
        ...row,
        items: itemsByOrder.get(Number(row.id)) || [],
      })),
    });
  } catch (err) {
    console.error('TTHG27 GET orders-by-store-summary:', err.message || err);
    return res.status(500).json({ error: 'Failed to load store order summary' });
  }
}

async function dashboardHandler(_req, res) {
  if (!isDatabaseConfigured()) return dbUnavailable(_req, res);
  try {
    const { rows } = await pool.query(`
      SELECT
        o.id,
        o.created_at,
        o.store_name,
        o.banner,
        o.user_name,
        o.email       AS store_email,
        o.rep_email,
        o.total_value::numeric::float8 AS total_value
      FROM orders o
      ORDER BY o.total_value DESC, o.created_at DESC
    `);
    const grand = rows.reduce((s, r) => s + (r.total_value || 0), 0);
    res.json({ orders: rows, grandTotal: parseFloat(grand.toFixed(2)) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function dashboardChartsHandler(_req, res) {
  if (!isDatabaseConfigured()) return dbUnavailable(_req, res);
  try {
    const [offersRes, statesRes, repsRes] = await Promise.all([
      pool.query(`
        SELECT oi.offer_id AS label, COUNT(*)::int AS value
        FROM order_items oi
        GROUP BY oi.offer_id
        ORDER BY value DESC
        LIMIT 12
      `),
      pool.query(`
        SELECT ${ORDER_STATE_EXPR} AS label,
               SUM(o.total_value)::numeric::float8 AS value
        FROM orders o
        GROUP BY 1
        ORDER BY value DESC
      `),
      pool.query(`
        SELECT COALESCE(NULLIF(o.rep_email,''), 'Unknown') AS label,
               SUM(o.total_value)::numeric::float8 AS value
        FROM orders o
        GROUP BY o.rep_email
        ORDER BY value DESC
      `),
    ]);
    res.json({
      offerQty: offersRes.rows,
      stateSales: statesRes.rows,
      repSales: repsRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function dashboardCsvHandler(_req, res) {
  if (!isDatabaseConfigured()) return dbUnavailable(_req, res);
  try {
    const { rows } = await pool.query(
      `
      SELECT
        o.id                                                              AS order_id,
        'Confirmed'                                                       AS order_status,
        ${ORDER_STATE_EXPR}                                               AS state,
        o.store_code                                                      AS customer_number,
        COALESCE(NULLIF(TRIM(o.entered_store_name), ''), o.store_name)    AS customer_name,
        o.email                                                           AS customer_email,
        o.user_name                                                       AS order_placed_by,
        30152                                                             AS vendor_number,
        'ENERGIZER AUSTRALIA'                                             AS vendor_name,
        CASE
          WHEN oi.drop_month IS NOT NULL AND oi.drop_month != ''
          THEN '01/' || LPAD(EXTRACT(MONTH FROM TO_DATE(oi.drop_month, 'Month'))::TEXT, 2, '0') || '/${EXPO_DROP_YEAR}'
          ELSE ''
        END                                                               AS drop_date_into_store,
        of.hth_code                                                       AS item_number,
        COALESCE(of.description, oi.description)                          AS item_desc,
        of.range_name                                                     AS sub_range_number,
        ''                                                                AS commodity_number,
        of.range_name                                                     AS commodity_name,
        'Claim'                                                           AS order_type,
        'SingleDeal'                                                      AS deal_type,
        of.offer_group                                                    AS parcel_name,
        of.qty                                                            AS ctns_ordered,
        of.expo_charge_back_cost::text                                    AS deal_value_per_ctn,
        of.srp_promo_rrp::text                                            AS gross_ctn_value,
        CASE
          WHEN of.srp_promo_rrp IS NOT NULL AND of.expo_charge_back_cost IS NOT NULL
          THEN (of.srp_promo_rrp - of.expo_charge_back_cost)::TEXT
          ELSE ''
        END                                                               AS net_ctn_value,
        CASE
          WHEN of.expo_total_cost IS NOT NULL AND of.qty IS NOT NULL AND of.qty > 0
          THEN (of.expo_total_cost * GREATEST(1, oi.quantity))::TEXT
          ELSE (oi.cost * GREATEST(1, oi.quantity))::TEXT
        END                                                               AS extended_deal_value,
        CASE
          WHEN of.srp_promo_rrp IS NOT NULL AND of.qty IS NOT NULL
          THEN (of.srp_promo_rrp * of.qty)::TEXT
          ELSE ''
        END                                                               AS extended_gross_order_value,
        CASE
          WHEN of.srp_promo_rrp IS NOT NULL AND of.expo_charge_back_cost IS NOT NULL AND of.qty IS NOT NULL
          THEN ((of.srp_promo_rrp - of.expo_charge_back_cost) * of.qty)::TEXT
          ELSE ''
        END                                                               AS extended_net_order_value
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN offers of ON of.offer_key = oi.offer_id
        AND LOWER(TRIM(COALESCE(of.description, ''))) = LOWER(TRIM(COALESCE(oi.description, '')))
      ORDER BY o.total_value DESC, o.id, oi.id, of.hth_code
      `,
    );

    const headers = [
      'Order Number', 'Order Status', 'State', 'Customer Number', 'Customer Name',
      'Customer Email', 'Order Placed By', 'Vendor Number', 'Vendor Name',
      'Drop Date Into Store', 'Item Number', 'Item Desc', 'Sub Range Number',
      'Commodity Number', 'Commodity Name', 'Order Type', 'Deal Type', 'Parcel Name',
      'Ctns Ordered (qty)', 'Deal Value Per Ctn $', 'Gross Ctn Value $',
      'Net Ctn Value $', 'Extended Deal Value $', 'Extended Gross Order Value $',
      'Extended Net Order Value $',
    ];

    const keys = [
      'order_id', 'order_status', 'state', 'customer_number', 'customer_name',
      'customer_email', 'order_placed_by', 'vendor_number', 'vendor_name',
      'drop_date_into_store', 'item_number', 'item_desc', 'sub_range_number',
      'commodity_number', 'commodity_name', 'order_type', 'deal_type', 'parcel_name',
      'ctns_ordered', 'deal_value_per_ctn', 'gross_ctn_value',
      'net_ctn_value', 'extended_deal_value', 'extended_gross_order_value',
      'extended_net_order_value',
    ];

    if (!rows.length) return res.status(200).send(headers.join(','));

    const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      headers.join(','),
      ...rows.map((r) => keys.map((k) => escape(r[k])).join(',')),
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tthg27_orders_${EXPO_DROP_YEAR}-${Date.now()}.csv"`,
    );
    res.send(csv);
  } catch (err) {
    console.error('TTHG27 GET dashboard/csv:', err.message || err);
    res.status(500).json({ error: err.message });
  }
}

async function sales25StubHandler(_req, res) {
  res.json({
    categories: [],
    unmapped: { qty: 0, value: 0 },
    totals: {
      currentQty: 0,
      currentValue: 0,
      sales25Qty: 0,
      sales25Value: 0,
    },
    sales25Loaded: false,
  });
}

async function targetStubHandler(_req, res) {
  res.json({
    targetLoaded: false,
    national: {
      total: emptyTargetBucket(),
      nonMso: emptyTargetBucket(),
      mso: emptyTargetBucket(),
    },
    states: [],
    unmapped: { total: 0, nonMso: 0, mso: 0 },
  });
}

module.exports = { registerReportingRoutes };