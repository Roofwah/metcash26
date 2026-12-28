# TTHG 27 — Total Tools & Hardware Group (Energizer)

February 2027 conference ordering: **iPad first** (Metcash 26 UX), then kiosk (IHG 26) after iPad sign-off — see `docs/IPAD_FIRST.md`. Shared backend on PostgreSQL schema **`tthg27`**.

| Surface | Foundation | Path (Phase 1+) |
|---------|------------|-----------------|
| iPad | `channels/metcash26` | `channels/tthg27/ipad/` (Phase 3 fork) |
| Kiosk | `channels/ihg27` | `channels/tthg27/kiosk/` (Phase 4 fork) |
| Shared API + data | This channel | `channels/tthg27/backend/` |

**Living docs:** `docs/GO_LIVE_CHECKLIST.md` (deploy like WW26 on Metcash Render), `MASTER_SPEC.md`, `DECISION_REGISTER.md`, `IMPLEMENTATION_PLAN.md`, `DATA_VALIDATION_REGISTER.md`, `ACCEPTANCE_CRITERIA.md`, `PROGRESS.md`.

**Dev offers file:** `data/offers.csv` (from `Offers 27.csv` — not wired to legacy `ihg27` or Metcash `offers.csv`).

**Home hero logo:** `assets/tthg27-expo27-home.png` (see `docs/CREATIVE_ASSETS.md`).

## Local ports (planned)

| Service | Port |
|---------|------|
| TTHG27 standalone API | 5005 |
| Bundled on Metcash | `/tthg27`, `/api/tthg27/*` |

## Commands

```bash
cd channels/tthg27
npm run install-all
npm run schema:init   # requires DATABASE_URL (see docs/DATABASE.md)
npm run offers:load   # import data/offers.csv → tthg27.offers
```

**Database:** same **`DATABASE_URL` as Metcash**, schema **`tthg27`** — see `docs/DATABASE.md`. Do not use Metcash `public` order tables.

**Offers API (standalone port 5005 or bundled on Metcash):**

- `GET /api/tthg27/offers` — 8 offer groups (IHG-shaped JSON)
- `GET /api/tthg27/offers/:offerId` — line detail / tiers
- `POST /api/tthg27/reload-offers` — reload from CSV
- `POST /api/tthg27/save-order` — persist order to TTHG Postgres
- `GET /api/tthg27/dashboard` (+ `/charts`, `/csv`) — reporting (Metcash-shaped)
- `GET /api/tthg27/orders-by-store-summary` — prior orders for a store
- `GET /tthg27/assets/tthg27-expo27-home.png` — home hero