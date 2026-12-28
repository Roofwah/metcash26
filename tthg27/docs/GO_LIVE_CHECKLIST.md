# TTHG 27 — Go-live checklist (same path as Metcash / WW26)

TTHG is **not** a new hosting stack. It ships on the **existing Energizer / Metcash Render app** (`metcash26-app`, `render-build` / `render-start`). Same login, same hub, same Postgres **`DATABASE_URL`** — separate **schema** and **CSV data** only.

| Metcash | WW26 | TTHG 27 |
|---------|------|---------|
| `public` schema, Metcash offers/stores/orders | `ww26` schema | **`tthg27` schema** |
| `/metcash26` | `/ww26` | **`/tthg27/ipad`** |
| `backend/offers.csv` | WW offers | **`channels/tthg27/data/offers.csv`** |
| `/api/dashboard` | `/api/ww26/...` | **`/api/tthg27/dashboard`** |

You do **not** need a new Railway or Render service for TTHG unless you choose to.

---

## A. Code (repo) — done

- [x] iPad app built in Metcash `render-build` (see `channels/metcash26/package.json`)
- [x] API mounted at `/api/tthg27/*` via `attachTthg27` on Metcash `server.js`
- [x] Orders → `tthg27.orders` / `order_items` (not `public.orders`)
- [x] Order confirmation email (Resend SMTP — same env as Metcash: `SMTP_*`, `ORDER_EMAIL_FROM`)
- [x] Dashboard + CSV + store order summary → `/api/tthg27/dashboard*`
- [x] Master data: `data/offers.csv`, `data/stores/ihg26stores.csv`

---

## B. Render (one-time on existing **metcash26-app**)

Same place you already set `DATABASE_URL` and `WW26_DB_SCHEMA`.

1. **Environment variables** (Web service → Environment):
   - `DATABASE_URL` — already set (Supabase/Render Postgres). **Do not change for TTHG.**
   - `TTHG27_DB_SCHEMA` = `tthg27` (optional; default is `tthg27`)
   - `DB_SSL` — same as Metcash (`false` on Render internal DB, or `true` for Supabase)
   - Auth/SMTP — unchanged (shared rep login)

2. **Deploy** — push to the repo Render watches (`render-build` already builds TTHG iPad).

3. **Initialize TTHG schema** (once per database, against production `DATABASE_URL`):

   From your machine (or Render shell) with production URL:

   ```bash
   cd channels/tthg27
   export DATABASE_URL='postgresql://...'   # same as Metcash prod
   npm run schema:init
   npm run offers:load
   npm run stores:load    # when store CSV is ready
   ```

4. **Verify**

   ```bash
   curl https://YOUR-HOST/api/tthg27/healthz
   # expect: databaseConfigured: true, schema: "tthg27"

   curl https://YOUR-HOST/api/tthg27/offers
   # expect: 8 offer groups
   ```

5. **Smoke test in browser**
   - Hub → TTHG → login → name → store → offers → submit order
   - Top nav → **Dashboard** → orders appear
   - **Download CSV** → `tthg27_orders_2027-….csv`
   - Store confirm → no “Could not load recent orders” (when DB + auth OK)

---

## C. Data you maintain (TTHG-only files)

| File | Purpose |
|------|---------|
| `channels/tthg27/data/offers.csv` | Offer lines (from Offers 27) → `npm run offers:load` or `POST /api/tthg27/reload-offers` |
| `channels/tthg27/data/stores/*.csv` | Ship-to / geo stores → `npm run stores:load` or reload API |
| Dashboard CSV export | Download from app (not a committed file required) |

---

## D. Not in scope yet (Metcash parity stubs)

- [ ] **FY25 vs orders** tab — needs TTHG sales history CSV (Metcash uses `sales25.csv`)
- [ ] **Targets** tab — needs TTHG `target.csv` equivalent
- [ ] Kiosk fork (`tthg27_kiosk` channel) — Phase 4

---

## E. Local dev (same as Metcash)

```bash
# Terminal 1 — Metcash API (bundles TTHG)
cd channels/metcash26/backend && npm start   # :5001

# Terminal 2 — TTHG iPad
cd channels/tthg27/ipad && npm start         # :3005

export DATABASE_URL=postgresql://...
cd channels/tthg27 && npm run schema:init && npm run offers:load
```

Open: http://localhost:3005/tthg27/ipad/

---

## If something fails

| Symptom | Likely fix |
|---------|------------|
| `Order storage unavailable` | `DATABASE_URL` missing on service; run `schema:init` |
| Dashboard empty / Metcash orders showing | Old build; ensure app uses `/api/tthg27/dashboard` not `/api/dashboard` |
| Recent orders error | Not logged in, or DB not configured |
| `healthz` shows `databaseConfigured: false` | Set `DATABASE_URL` on web service, redeploy |

See also: `docs/DATABASE.md`