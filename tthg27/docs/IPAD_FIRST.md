# TTHG 27 — iPad-first delivery plan

**Approved sequencing (Flow, 2025-12-22):** Complete and UAT the **iPad** application before starting the **kiosk** fork.

## In scope now

- `channels/tthg27/ipad/` — Metcash UX, TTHG branding, `/api/tthg27/*`
- Store identify → offers → cart → review → submit → thank-you
- Mar / May / Jul drops, $500 ex GST per drop
- Eight Offers 27 program groups (IHG-shaped CSV)

## Explicitly deferred

| Item | Notes |
|------|--------|
| **Phase 4 kiosk** | `channels/tthg27/kiosk/` — no build until iPad sign-off |
| Kiosk-only UX | Touch layout, stand flow, session reset nuances |
| IHG27 hub tile | Remains hidden |

## Exit criteria before kiosk

See `ACCEPTANCE_CRITERIA.md` Phase 3 checkboxes (E2E on device, orders in `tthg27`, open items waived or closed).