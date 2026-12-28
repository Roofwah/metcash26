# Phase 1 — Progress report

**Date:** 2025-12-22  
**Authority:** Flow Marketing formal approval to proceed.

## Completed tasks

- Created `channels/tthg27/` channel with shared backend scaffold.
- Implemented PostgreSQL schema bootstrap (`tthg27`): `stores`, `offers`, `orders`, `order_items`, `project_meta`.
- Added `backend/db.js`, `initSchema.js`, `conference.js`, `server.js`, `bundle.js`.
- Copied development offers: `data/offers.csv` ← Offers 27.csv.
- Published living docs: MASTER_SPEC, DECISION_REGISTER, IMPLEMENTATION_PLAN, DATA_VALIDATION_REGISTER, ACCEPTANCE_CRITERIA, PROGRESS.
- Registered **`tthg27`** in channel registry and Energizer hub; **`ihg27`** set to **hidden**.
- Wired `attachTthg27` into `channels/metcash26/backend/server.js` (health + status only).
- Extended `render-build` and `deploy-energizer-hub.sh` to include `tthg27/` (no production deploy performed).
- Documented iPad/kiosk fork targets under `ipad/` and `kiosk/`.

## Files created

- `channels/tthg27/**` (see repo tree)
- `channels/tthg27/docs/**`

## Files modified

- `channels/metcash26/backend/server.js` — TTHG27 bundle mount
- `channels/metcash26/backend/energizerHub.js` — hub channel list
- `channels/metcash26/package.json` — render-build
- `channels/metcash26/scripts/deploy-energizer-hub.sh` — rsync tthg27
- `packages/channel-registry/index.js` — tthg27 active
- `package.json` (root) — `channels:tthg27` script

## Git branch / commits

- **`dble-platform` is not currently a git repository** — no branch or commit SHA.
- **Action:** `git init` + branch `tthg27/phase-1` when Flow enables VCS on monorepo (or commit via deploy repo only for infra paths).

## Regression / tests

| Test | Result |
|------|--------|
| `attachTthg27` → `GET /api/tthg27/healthz` (skip DB init) | **Pass** — schema `tthg27`, min $500, Mar/May/Jul drops |
| Metcash26 server load with bundle | Not run (no full stack in CI) |
| Production deploy | **Not performed** |
| Metcash / WW26 / ihg27 data | **Unchanged** |

## Outstanding dependencies

- E-01 Energizer store master
- E-02 CSV pricing sign-off (V-01–V-07)
- E-03 Creative assets
- Git repository for traceable commits

## Blockers

- None for Phase 2 start.

## Readiness for Phase 2

**Ready.** Begin offers loader into `tthg27.offers` using `data/offers.csv`, without touching Metcash `public.offers` or legacy `ihg27/offers.csv`.