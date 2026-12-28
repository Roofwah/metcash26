'use strict';

const { registerTthg27Api, API_PREFIX } = require('./registerApi');

/**
 * Mount TTHG27 shared backend on Metcash service.
 * Phase 2: offers API + creative static assets under /tthg27/assets.
 */
async function attachTthg27(parentApp, options = {}) {
  const result = await registerTthg27Api(parentApp, {
    ...options,
    requireAuth: options.requireAuth || null,
  });
  return {
    ok: true,
    api: true,
    static: true,
    schema: result.schema,
    phase: result.phase,
    apiPrefix: API_PREFIX,
  };
}

module.exports = { attachTthg27, API_PREFIX };