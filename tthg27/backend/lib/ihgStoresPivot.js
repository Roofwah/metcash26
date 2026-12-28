'use strict';

function padStoreNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.padStart(6, '0').slice(-6);
}

function sanitizePerformance(value) {
  const v = String(value || '').trim();
  if (!v || v === '-' || /^#DIV\/0!$/i.test(v)) return '';
  return v;
}

const CATEGORY_TO_COLUMN = {
  Overall: 'Overall',
  Automotive: 'Automotive',
  'Energy Storage': 'Energy Storage',
  Lighting: 'Lighting',
  'Special Order Hardware': 'Special Order Hardware',
};

function pivotLongStoreRows(rawRows) {
  const overallByStoreName = new Map();
  const byStore = new Map();

  for (const cleanData of rawRows) {
    const storeRaw = (cleanData.Store || '').trim();
    const name = (cleanData.Name || '').trim();
    const category = (cleanData['IHG Category'] || '').trim();
    const performance = sanitizePerformance(cleanData.Performance);

    if (!storeRaw && category === 'Overall' && name.endsWith(' Total')) {
      const key = name.replace(/\s+Total\s*$/i, '').trim();
      if (key) overallByStoreName.set(key, performance);
      continue;
    }

    const storeNumber = padStoreNumber(storeRaw);
    if (!storeNumber) continue;

    if (!byStore.has(storeNumber)) {
      byStore.set(storeNumber, {
        Store: storeNumber,
        Name: name,
        Banner: 'TTHG',
        Overall: '',
        Automotive: '',
        'Energy Storage': '',
        Lighting: '',
        'Special Order Hardware': '',
      });
    }

    const rec = byStore.get(storeNumber);
    if (name) rec.Name = name;
    const col = CATEGORY_TO_COLUMN[category];
    if (col) rec[col] = performance;
  }

  for (const rec of byStore.values()) {
    if (!rec.Overall && rec.Name) {
      rec.Overall = overallByStoreName.get(rec.Name) || '';
    }
  }

  return [...byStore.values()];
}

function wideRowsFromCleanRow(cleanData) {
  const storeNumber = padStoreNumber(cleanData.Store || cleanData['Store']);
  if (!storeNumber) return null;
  return {
    Store: storeNumber,
    Name: (cleanData.Name || '').trim(),
    Banner: (cleanData.Banner || 'TTHG').trim(),
    Overall: sanitizePerformance(cleanData.Overall),
    Automotive: sanitizePerformance(cleanData.Automotive),
    'Energy Storage': sanitizePerformance(cleanData['Energy Storage']),
    Lighting: sanitizePerformance(cleanData.Lighting),
    'Special Order Hardware': sanitizePerformance(cleanData['Special Order Hardware']),
  };
}

function mapStoreRowToApi(row) {
  const legacy =
    row.legacyStore != null
      ? String(row.legacyStore)
      : row.Store != null
        ? String(row.Store)
        : '';
  return {
    soldTo: row.soldTo ? String(row.soldTo) : '',
    storeNo: legacy || String(row.Store || ''),
    legacyStore: legacy,
    storeName: row.Name,
    banner: row.Banner || 'TTHG',
    street: row.street || '',
    suburb: row.suburb || '',
    state: row.state || '',
    pcode: row.zip || row.pcode || '',
    overall: row.Overall || '',
    automotive: row.Automotive || '',
    energyStorage: row['Energy Storage'] || '',
    lighting: row.Lighting || '',
    specialOrderHardware: row['Special Order Hardware'] || '',
  };
}

module.exports = {
  padStoreNumber,
  pivotLongStoreRows,
  wideRowsFromCleanRow,
  mapStoreRowToApi,
  sanitizePerformance,
};