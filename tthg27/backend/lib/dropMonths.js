'use strict';

const DROP_MONTHS = ['March', 'May', 'July'];

function normalizeDropMonth(value) {
  const v = String(value || '').trim();
  if (DROP_MONTHS.includes(v)) return v;
  if (/^mar/i.test(v)) return 'March';
  if (/^may/i.test(v)) return 'May';
  if (/^jul/i.test(v)) return 'July';
  return 'March';
}

module.exports = { DROP_MONTHS, normalizeDropMonth };