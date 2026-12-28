# TTHG 27 — Master specification

## Objective

Deliver Energizer **Total Tools & Hardware Group (TTHG)** conference ordering for **February 2027**:

1. **iPad application** — Metcash 26 interaction model.
2. **Kiosk application** — IHG 26 stand kiosk model.
3. **Shared backend** — one offers dataset, store master, Postgres orders, validation, reporting.

## In scope

- Store identify, contact capture, browse offers, cart, delivery months (Mar/May/Jul), review, submit, confirm.
- $500 ex GST minimum **per delivery drop**.
- `order_channel` discrimination: `tthg27_ipad` | `tthg27_kiosk`.
- Schema **`tthg27`** on shared Render Postgres (same host as Metcash; isolated tables).

## Out of scope

- Spin-to-win, MSO multi-store matrix, changes to Metcash26/WW26/IHG26 historical orders.
- Automatic correction of Offers CSV pricing (see validation register).

## Architecture (approved)

```
channels/tthg27/backend   → schema, shared API (bundle on Metcash server)
channels/tthg27/ipad      → Phase 3 fork of channels/metcash26
channels/tthg27/kiosk     → Phase 4 fork of channels/ihg27
channels/tthg27/data      → offers.csv (dev), stores/ (pending)
```

## URLs (target)

| Surface | Path |
|---------|------|
| Hub card | `/energizerAU` → `/tthg27` |
| API | `/api/tthg27/*` |
| iPad UI | `/tthg27/ipad` or `/tthg27` (TBD Phase 3) |
| Kiosk UI | `/tthg27/kiosk` (TBD Phase 4) |

## References

- Decision register: `DECISION_REGISTER.md`
- Implementation plan: `IMPLEMENTATION_PLAN.md`
- Progress: `PROGRESS.md`