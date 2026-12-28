'use strict';

const {
  parseStoresFromCsvFile,
  loadStoresCsvToDatabase,
  resolveStoresCsvPath,
} = require('./loadStoresCsv');
const { mapStoreRowToApi, padStoreNumber } = require('./lib/ihgStoresPivot');
const {
  buildGeoIndexes,
  normalizeState,
  normalizeSuburbKey,
  titleCaseSuburb,
  onlyDigits,
} = require('./lib/ihg26storesParser');
const { pool } = require('./db');

/** @type {Map<string, object>} wide row by lookup key */
let storesById = new Map();
/** @type {object[]} */
let geoAccounts = [];
let geoIndexes = null;
let storesV2Geo = false;

function indexRows(rows) {
  const map = new Map();
  for (const row of rows) {
    if (row.Store) map.set(String(row.Store), row);
    if (row.soldTo) map.set(String(row.soldTo), row);
    if (row.legacyStore) {
      const leg = String(row.legacyStore);
      map.set(leg, row);
      const padded = padStoreNumber(leg);
      if (padded) map.set(padded, row);
    }
  }
  return map;
}

/** One row per soldTo/Store — Map.values() repeats the same object for each lookup alias. */
function uniqueWideRows(mapOrRows) {
  const iter = mapOrRows instanceof Map ? mapOrRows.values() : mapOrRows;
  const seen = new Set();
  const list = [];
  for (const row of iter) {
    const id = String(row.soldTo || row.Store || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    list.push(row);
  }
  return list;
}

function wideRowToGeoAccount(row) {
  return {
    soldTo: row.soldTo,
    legacyStore: row.legacyStore,
    name: row.Name,
    street: row.street,
    suburb: row.suburb,
    suburbKey: normalizeSuburbKey(row.suburb),
    state: row.state,
    zip: row.zip,
    banner: row.Banner || 'TTHG',
  };
}

async function reloadStores() {
  const csvPath = resolveStoresCsvPath();
  if (!csvPath) {
    storesById = new Map();
    geoAccounts = [];
    geoIndexes = null;
    storesV2Geo = false;
    return { count: 0, path: null };
  }

  if (process.env.DATABASE_URL) {
    const parsed = await parseStoresFromCsvFile(csvPath);
    const result = await loadStoresCsvToDatabase(csvPath);
    storesById = await loadFromDatabase();
    storesV2Geo = Boolean(parsed.v2Geo);
    geoAccounts = [];
    geoIndexes = null;
    if (storesV2Geo) {
      geoAccounts = uniqueWideRows(storesById).map(wideRowToGeoAccount);
      geoIndexes = buildGeoIndexes(geoAccounts);
    }
    return { ...result, source: 'postgres', v2Geo: storesV2Geo };
  }

  const { rows, v2Geo } = await parseStoresFromCsvFile(csvPath);
  storesById = indexRows(rows);
  storesV2Geo = Boolean(v2Geo);
  geoAccounts = [];
  geoIndexes = null;
  if (storesV2Geo) {
    geoAccounts = uniqueWideRows(rows).map((row) => wideRowToGeoAccount({
      ...row,
      soldTo: String(row.soldTo),
      Banner: row.Banner || 'TTHG',
    }));
    geoIndexes = buildGeoIndexes(geoAccounts);
  }
  return { count: rows.length, path: csvPath, source: 'csv', v2Geo: storesV2Geo };
}

async function loadFromDatabase() {
  const { rows } = await pool.query(`SELECT store_id, store_name, banner, metadata FROM stores`);
  const map = new Map();
  for (const r of rows) {
    const meta = typeof r.metadata === 'object' ? r.metadata : {};
    const wide = {
      Store: meta.storeKey || r.store_id,
      soldTo: meta.soldTo || (/^\d+$/.test(r.store_id) && String(r.store_id).length > 6 ? r.store_id : ''),
      legacyStore: meta.legacyStore || '',
      Name: r.store_name,
      Banner: r.banner || 'TTHG',
      street: meta.street || '',
      suburb: meta.suburb || '',
      state: meta.state || '',
      zip: meta.zip || '',
      Overall: meta.overall || '',
      Automotive: meta.automotive || '',
      'Energy Storage': meta.energyStorage || '',
      Lighting: meta.lighting || '',
      'Special Order Hardware': meta.specialOrderHardware || '',
    };
    map.set(String(r.store_id), wide);
    if (wide.Store) map.set(String(wide.Store), wide);
    if (wide.legacyStore) {
      map.set(String(wide.legacyStore), wide);
      const padded = padStoreNumber(wide.legacyStore);
      if (padded) map.set(padded, wide);
    }
  }
  return map;
}

async function warmStoresOnStartup() {
  if (process.env.TTHG27_SKIP_STORES_LOAD === 'true') return null;
  try {
    return await reloadStores();
  } catch (err) {
    console.error('TTHG27 stores warm load failed:', err.message || err);
    return null;
  }
}

function resolveWideRow(id) {
  const raw = String(id || '').trim();
  if (!raw) return null;
  if (storesById.has(raw)) return storesById.get(raw);
  const digits = onlyDigits(raw);
  if (digits && storesById.has(digits)) return storesById.get(digits);
  const padded = padStoreNumber(raw);
  if (padded && storesById.has(padded)) return storesById.get(padded);
  return null;
}

function getStoreByNumber(storeNumber) {
  const row = resolveWideRow(storeNumber);
  if (!row) return null;
  return mapStoreRowToApi(row);
}

function listStates() {
  if (!geoIndexes) return [];
  return [...geoIndexes.states].sort();
}

function listSuburbs(state) {
  if (!geoIndexes) return [];
  const st = normalizeState(state);
  const set = geoIndexes.suburbsByState.get(st);
  if (!set) return [];
  return [...set].map(titleCaseSuburb).sort((a, b) => a.localeCompare(b));
}

function listAccountsInSuburb(state, suburb) {
  if (!geoIndexes) return [];
  const st = normalizeState(state);
  const su = normalizeSuburbKey(suburb);
  const geoKey = `${st}|${su}`;
  const accounts = geoIndexes.accountsByStateSuburb.get(geoKey) || [];
  const seen = new Set();
  return accounts.filter((a) => {
    const key = String(a.soldTo || a.legacyStore || '').trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map((a) => ({
    soldTo: a.soldTo,
    storeNo: a.legacyStore || a.soldTo,
    storeName: a.name,
    street: a.street || '',
    suburb: a.suburb,
    state: a.state,
    pcode: a.zip || '',
    banner: a.banner || 'TTHG',
  }));
}

function storeCount() {
  const keys = new Set();
  for (const row of storesById.values()) {
    if (row.soldTo) keys.add(String(row.soldTo));
    else if (row.Store) keys.add(String(row.Store));
  }
  return keys.size || storesById.size;
}

function isGeoStoresEnabled() {
  return storesV2Geo && geoIndexes != null;
}

module.exports = {
  warmStoresOnStartup,
  reloadStores,
  getStoreByNumber,
  listStates,
  listSuburbs,
  listAccountsInSuburb,
  storeCount,
  padStoreNumber,
  isGeoStoresEnabled,
};