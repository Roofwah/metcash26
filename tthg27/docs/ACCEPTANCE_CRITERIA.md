# TTHG 27 — Acceptance criteria (living)

## Phase 1 — Project preparation ✅ target

- [x] `channels/tthg27/` channel root with README
- [x] Living docs: MASTER_SPEC, DECISION_REGISTER, IMPLEMENTATION_PLAN, PROGRESS
- [x] Postgres schema module (`tthg27`) with `orders`, `order_items`, `offers`, `stores`
- [x] Dev copy of Offers 27 → `data/offers.csv`
- [x] Hub/registry entry **`tthg27`** (ihg27 hidden)
- [x] Metcash bundle hook `attachTthg27` (health only)
- [x] Deploy script includes `tthg27/` sync path (no production push)
- [ ] Git branch `tthg27/phase-1` (pending repo init)

## Phase 2 — Offers & data

- [x] Loader imports dev CSV into `tthg27.offers` (`npm run offers:load`)
- [x] All 8 offer groups visible in API (`GET /api/tthg27/offers`)
- [x] IHG-compatible offer list + detail JSON for kiosk fork
- [x] Hero asset served at `/tthg27/assets/tthg27-expo27-home.png`
- [ ] Validation register items closed or waived in writing (E-02)

## Phase 3 — iPad

- [x] Fork Metcash26 → `tthg27/ipad` with TTHG branding (hero, title)
- [x] Mar/May/Jul drops; no spin-to-win; no MSO
- [x] $500 ex GST per drop enforced (UI + API)
- [x] Build at `/tthg27/ipad/` on Metcash bundle
- [x] Orders POST `tthg27_ipad` → `/api/tthg27/save-order` (requires `DATABASE_URL`)
- [x] Legacy IHG-style offers listing + detail modal for all 8 program offers
- [ ] E2E device test: identify → cart → submit → thank-you
- [ ] Order confirmation email (Phase 5)

## Phase 4 — Kiosk

- [ ] Fork ihg27 → `tthg27/kiosk` with TTHG branding
- [ ] Same offers/rules; `tthg27_kiosk` channel
- [ ] Session reset on thank-you

## Phase 5 — Shared backend

- [ ] `POST /api/tthg27/save-order` shared by both UIs
- [ ] Dashboard/export filter by TTHG schema
- [ ] Order confirmation email path

## Phase 6–7 — QA & go-live

- [ ] Eight offers E2E both surfaces
- [ ] Concurrent orders; staging UAT; production deploy only after sign-off