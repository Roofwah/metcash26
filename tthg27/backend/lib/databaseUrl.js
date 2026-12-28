'use strict';

/**
 * Same path as WW26 on Metcash Render: shared `DATABASE_URL`, isolated schema `tthg27`.
 * Optional `TTHG27_DATABASE_URL` only if you intentionally use a second Postgres instance.
 */
function getDatabaseUrl() {
  return (process.env.DATABASE_URL || process.env.TTHG27_DATABASE_URL || '').trim();
}

function isDatabaseConfigured() {
  return getDatabaseUrl().length > 0;
}

module.exports = { getDatabaseUrl, isDatabaseConfigured };