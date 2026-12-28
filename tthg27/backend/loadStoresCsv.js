'use strict';

const fs = require('fs');
const csv = require('csv-parser');
const { pool } = require('./db');
const { resolveStoresCsvPath } = require('./lib/storesPath');
const { cleanKeys } = require('./lib/csvUtils');
const { pivotLongStoreRows, wideRowsFromCleanRow } = require('./lib/ihgStoresPivot');
const {
  detectIhg26V2,
  parseIhg26StoresV2,
  accountToWideRow,
} = require('./lib/ihg26storesParser');

function parseStoresFromCsvFile(filePath) {
  return new Promise((resolve, reject) => {
    const rawRows = [];
    let longFormat = false;
    let headerSnapshot = [];
    fs.createReadStream(filePath, { encoding: 'utf8' })
      .pipe(csv())
      .on('headers', (headers) => {
        headerSnapshot = headers.map((h) => String(h).trim().replace(/^\uFEFF/, ''));
        longFormat = headerSnapshot.includes('IHG Category');
      })
      .on('data', (data) => rawRows.push(cleanKeys(data)))
      .on('end', () => {
        if (detectIhg26V2(headerSnapshot)) {
          const { accounts } = parseIhg26StoresV2(rawRows);
          const results = accounts.map(accountToWideRow);
          resolve({ rows: results, longFormat: false, v2Geo: true, path: filePath });
          return;
        }
        const results = longFormat
          ? pivotLongStoreRows(rawRows)
          : rawRows.map(wideRowsFromCleanRow).filter(Boolean);
        resolve({ rows: results, longFormat, v2Geo: false, path: filePath });
      })
      .on('error', reject);
  });
}

async function loadStoresCsvToDatabase(filePath) {
  const csvPath = filePath || resolveStoresCsvPath();
  if (!csvPath) throw new Error('ihg26stores.csv not found');

  const { rows } = await parseStoresFromCsvFile(csvPath);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('DELETE FROM stores');
    for (const row of rows) {
      await client.query(
        `INSERT INTO stores (store_id, store_name, banner, metadata)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (store_id) DO UPDATE SET
           store_name = EXCLUDED.store_name,
           banner = EXCLUDED.banner,
           metadata = EXCLUDED.metadata,
           updated_at = NOW()`,
        [
          row.soldTo ? String(row.soldTo) : row.Store,
          row.Name,
          row.Banner || 'TTHG',
          JSON.stringify({
            soldTo: row.soldTo,
            legacyStore: row.legacyStore,
            street: row.street,
            suburb: row.suburb,
            state: row.state,
            zip: row.zip,
            storeKey: row.Store,
            overall: row.Overall,
            automotive: row.Automotive,
            energyStorage: row['Energy Storage'],
            lighting: row.Lighting,
            specialOrderHardware: row['Special Order Hardware'],
          }),
        ],
      );
    }
    await client.query('COMMIT');
    return { count: rows.length, path: csvPath };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = {
  parseStoresFromCsvFile,
  loadStoresCsvToDatabase,
  resolveStoresCsvPath,
};