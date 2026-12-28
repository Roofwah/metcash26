# TTHG 27 — Postgres (WW26-style on Metcash Render)

TTHG uses the **same `DATABASE_URL` as Metcash** on the existing web service. Data lives in schema **`tthg27`** — Metcash `public.orders` and WW `ww26` are not used for TTHG reads/writes.

## Environment variables

| Variable | Required | Purpose |
|----------|----------|---------|
| **`DATABASE_URL`** | Yes (shared with Metcash) | Same Render/Supabase URL as the hub app. |
| `TTHG27_DB_SCHEMA` | Optional | Default `tthg27`. |
| `TTHG27_DATABASE_URL` | Optional override | Only if TTHG must point at a second Postgres (not the normal setup). |
| `DB_SSL` | Same as Metcash | `false` on Render internal network, etc. |

No new Railway/Render **service** is required for TTHG — see **`GO_LIVE_CHECKLIST.md`**.

## One-time setup

```bash
cd channels/tthg27
export DATABASE_URL='postgresql://...'   # same URL as Metcash prod
npm run schema:init
npm run offers:load
```

## Reporting (Metcash conventions)

All routes are under `/api/tthg27` and query **`tthg27.orders` / `order_items` / `offers`**:

| Route | Metcash equivalent |
|-------|-------------------|
| `GET /api/tthg27/dashboard` | `/api/dashboard` |
| `GET /api/tthg27/dashboard/charts` | `/api/dashboard/charts` |
| `GET /api/tthg27/dashboard/csv` | `/api/dashboard/csv` |
| `GET /api/tthg27/orders-by-store-summary` | `/api/orders-by-store-summary` |
| `POST /api/tthg27/save-order` | (TTHG-only; not Metcash save) |

CSV download filename: `tthg27_orders_2027-<timestamp>.csv`.

## Health check

`GET /api/tthg27/healthz` includes `databaseConfigured` and which env var is in use.