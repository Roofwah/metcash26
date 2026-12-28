'use strict';

const { sanitizePerformance, padStoreNumber } = require('./ihgStoresPivot');

const PERFORMANCE_CATEGORIES = {
  Overall: 'Overall',
  Automotive: 'Automotive',
  'Energy Storage': 'Energy Storage',
  Lighting: 'Lighting',
  'Special Order Hardware': 'Special Order Hardware',
};

function onlyDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

function trim(value) {
  return String(value || '').trim();
}

function normalizeState(value) {
  const s = trim(value).toUpperCase();
  if (s === 'AUSTRALIAN CAPITAL TERRITORY') return 'ACT';
  return s;
}

function normalizeSuburbKey(value) {
  return trim(value).replace(/\s+/g, ' ').toUpperCase();
}

function titleCaseSuburb(key) {
  if (!key) return '';
  return key
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function legacyStoreKeys(raw) {
  const t = trim(raw);
  if (!t) return [];
  if (/^\d+$/.test(t)) {
    const keys = new Set([t]);
    const padded = padStoreNumber(t);
    if (padded) keys.add(padded);
    return [...keys];
  }
  return [t.toUpperCase()];
}

/**
 * New combined file: Ship To master + performance tail (misaligned columns).
 * Returns null if this is not the v2 header shape.
 */
function detectIhg26V2(headers) {
  const normalized = headers.map((h) => trim(h).replace(/^\uFEFF/, ''));
  return normalized.includes('SOLD-TO') && normalized.includes('STORE #');
}

function parseIhg26StoresV2(rawRows) {
  /** @type {Map<string, object>} */
  const performanceByLegacy = new Map();
  /** @type {object[]} */
  const accounts = [];

  for (const row of rawRows) {
    const group = trim(row.Group);

    if (group === 'Ship To') {
      const soldTo = onlyDigits(row['SOLD-TO'] || row['Group Number']);
      if (!soldTo) continue;

      const legacyStore = trim(row['STORE #']);
      const state = normalizeState(row.STATE);
      const suburbKey = normalizeSuburbKey(row.CITY);
      const suburbLabel = titleCaseSuburb(suburbKey);

      if (!state || !suburbKey) continue;

      const account = {
        soldTo,
        legacyStore,
        legacyStoreKeys: legacyStoreKeys(legacyStore),
        name: trim(row['SOLD-TO NAME']) || trim(row.Customer),
        street: trim(row.STREET),
        suburb: suburbLabel,
        suburbKey,
        state,
        zip: trim(row.ZIP),
        banner: trim(row['Super Group Name']) || trim(row.Customer) || 'TTHG',
        industry: trim(row.INDUSTRY),
        Overall: '',
        Automotive: '',
        'Energy Storage': '',
        Lighting: '',
        'Special Order Hardware': '',
      };
      accounts.push(account);
      continue;
    }

    if (!/^\d+$/.test(group)) continue;
    const category = trim(row.Customer);
    const col = PERFORMANCE_CATEGORIES[category];
    if (!col) continue;
    const performance = sanitizePerformance(row['Super Group Name']);
    if (!performance) continue;

    const keys = legacyStoreKeys(group);
    const primary = keys.find((k) => /^\d{6}$/.test(k)) || keys[0];
    if (!primary) continue;

    if (!performanceByLegacy.has(primary)) {
      performanceByLegacy.set(primary, {
        Overall: '',
        Automotive: '',
        'Energy Storage': '',
        Lighting: '',
        'Special Order Hardware': '',
      });
    }
    performanceByLegacy.get(primary)[col] = performance;
  }

  for (const account of accounts) {
    for (const key of account.legacyStoreKeys) {
      const perf = performanceByLegacy.get(key);
      if (!perf) continue;
      account.Overall = account.Overall || perf.Overall;
      account.Automotive = account.Automotive || perf.Automotive;
      account['Energy Storage'] = account['Energy Storage'] || perf['Energy Storage'];
      account.Lighting = account.Lighting || perf.Lighting;
      account['Special Order Hardware'] =
        account['Special Order Hardware'] || perf['Special Order Hardware'];
    }
  }

  return { accounts, performanceByLegacy };
}

function buildGeoIndexes(accounts) {
  const states = new Set();
  /** @type {Map<string, Set<string>>} */
  const suburbsByState = new Map();
  /** @type {Map<string, object[]>} */
  const accountsByStateSuburb = new Map();

  for (const account of accounts) {
    const st = account.state;
    const su = account.suburbKey;
    if (!st || !su) continue;
    states.add(st);
    if (!suburbsByState.has(st)) suburbsByState.set(st, new Set());
    suburbsByState.get(st).add(su);
    const geoKey = `${st}|${su}`;
    if (!accountsByStateSuburb.has(geoKey)) accountsByStateSuburb.set(geoKey, []);
    accountsByStateSuburb.get(geoKey).push(account);
  }

  for (const list of accountsByStateSuburb.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name));
  }

  return { states, suburbsByState, accountsByStateSuburb };
}

function accountToWideRow(account) {
  return {
    Store: account.legacyStore && /^\d+$/.test(account.legacyStore)
      ? padStoreNumber(account.legacyStore) || account.legacyStore
      : account.soldTo,
    soldTo: account.soldTo,
    legacyStore: account.legacyStore,
    Name: account.name,
    Banner: account.banner,
    street: account.street,
    suburb: account.suburb,
    state: account.state,
    zip: account.zip,
    Overall: account.Overall,
    Automotive: account.Automotive,
    'Energy Storage': account['Energy Storage'],
    Lighting: account.Lighting,
    'Special Order Hardware': account['Special Order Hardware'],
  };
}

module.exports = {
  detectIhg26V2,
  parseIhg26StoresV2,
  buildGeoIndexes,
  accountToWideRow,
  normalizeState,
  normalizeSuburbKey,
  titleCaseSuburb,
  onlyDigits,
};