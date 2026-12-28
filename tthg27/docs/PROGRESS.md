# TTHG 27 — Progress tracker

Last updated: Phase 2 in progress.

## Phase 1 — Project preparation

| ID | Task | Status |
|----|------|--------|
| 1.1 | TTHG naming in hub/registry | **Done** |
| 1.2 | Branch `tthg27/phase-1` | **Blocked** — `dble-platform` not a git repo yet |
| 1.3 | Preliminary ihg27 inventory | **Done** (discovery) |
| 1.4 | Deploy mirror script + render-build paths | **Done** (monorepo only; no push) |
| 1.5 | Isolation from historical apps | **Done** — schema `tthg27`, no Metcash table writes |
| 1.6 | Schema ADR + `initSchema` | **Done** |

## Phase 2 — Offers & data

| ID | Task | Status |
|----|------|--------|
| 2.1 | CSV loader → `tthg27.offers` | **Done** |
| 2.2 | `GET /api/tthg27/offers` (+ detail, reload) | **Done** |
| 2.3 | CSV-only dev mode (no `DATABASE_URL`) | **Done** |
| 2.4 | Static hero at `/tthg27/assets/` | **Done** |
| 2.5 | Validation register sign-off | Open (E-02) |

## Phase 3–7

| Phase | Status |
|-------|--------|
| 2 (remaining) | E-02 pricing waiver |
| 3 iPad | **In progress** — fork built; hub → `/tthg27/ipad/` |
| 4 Kiosk | Not started |
| 5 Shared backend | Not started |
| 6 QA | Not started |
| 7 Deploy | Not started (explicitly deferred) |