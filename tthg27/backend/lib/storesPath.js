'use strict';

const fs = require('fs');
const path = require('path');

function resolveStoresCsvPath() {
  const envPath = process.env.TTHG27_STORES_CSV;
  if (envPath && fs.existsSync(envPath)) return path.resolve(envPath);

  const candidates = [
    path.join(__dirname, '..', '..', 'data', 'stores', 'ihg26stores.csv'),
    path.join(__dirname, '..', '..', 'data', 'stores', 'stores.csv'),
    path.join(__dirname, '..', '..', '..', 'ihg27', 'backend', 'ihg26stores.csv'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

module.exports = { resolveStoresCsvPath };