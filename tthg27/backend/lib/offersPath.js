'use strict';

const fs = require('fs');
const path = require('path');

function resolveOffersCsvPath() {
  const envPath = process.env.TTHG27_OFFERS_CSV;
  if (envPath && fs.existsSync(envPath)) return path.resolve(envPath);

  const candidates = [
    path.join(__dirname, '..', '..', 'data', 'offers.csv'),
    path.join(__dirname, '..', 'data', 'offers.csv'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

module.exports = { resolveOffersCsvPath };