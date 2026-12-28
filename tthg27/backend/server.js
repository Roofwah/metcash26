require('dotenv').config();

const express = require('express');
const cors = require('cors');
const { registerTthg27Api } = require('./registerApi');
const { DB_SCHEMA } = require('./db');

const PORT = Number(process.env.PORT || process.env.TTHG27_PORT || 5005);
const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

async function boot() {
  await registerTthg27Api(app, { skipDbInit: process.env.TTHG27_SKIP_DB_INIT === 'true' });

  app.listen(PORT, () => {
    console.log(`TTHG27 API http://localhost:${PORT} (schema: ${DB_SCHEMA})`);
    console.log(`  GET http://localhost:${PORT}/api/tthg27/offers`);
  });
}

boot().catch((err) => {
  console.error('TTHG27 boot failed:', err.message || err);
  process.exit(1);
});