# TTHG 27 — Decision register (approved)

**Status:** Locked for development (Flow Marketing approval, 2025-12-22).  
Do not re-open without documented scope change.

| ID | Decision | Outcome |
|----|----------|---------|
| D-01 | Project name | **TTHG 27** (not IHG 27) |
| D-02 | Conference timing | February 2027 |
| D-03 | iPad foundation | **Metcash 26** UX and ordering workflow |
| D-04 | Kiosk foundation | **IHG 26** kiosk UX (orientation, touch, flow) |
| D-05 | Shared backend | One API, offers, stores, orders, validation, reporting |
| D-06 | Database isolation | Dedicated PostgreSQL schema **`tthg27`** |
| D-07 | Historical data | **No** changes to Metcash26 / WW26 / IHG26 production data |
| D-08 | Dev offers file | **`channels/tthg27/data/offers.csv`** (from Offers 27.csv) |
| D-09 | Auth | Rep OTP via existing Metcash **`/api/auth/*`** + session cookie |
| D-10 | Delivery months | **March, May, July 2027** |
| D-11 | Order deadline | End of July 2027 (metadata + business rules) |
| D-12 | Minimum order | **$500 ex GST per delivery month/drop** (enforce in UI/API) |
| D-13 | Order source | `order_channel`: **`tthg27_ipad`** \| **`tthg27_kiosk`** |
| D-14 | MSO matrix | **Out of scope** |
| D-15 | Spin-to-win | **Excluded** |
| D-16 | Offers format | **Legacy wide CSV** (IHG-style), not Metcash FIXED/SPLIT |
| D-17 | Kiosk order storage | **Postgres** (no new XML for TTHG); IHG27 XML legacy unchanged |
| D-18 | Repo strategy | Develop in **`dble-platform/channels/tthg27`**; deploy via **`metcash26-app`** mirror (when approved) |
| D-19 | Branch strategy | Feature branch **`tthg27/phase-1`** (or successor) per phase; **no production deploy** until UAT |
| D-20 | Hub route | **`/tthg27`** (+ `/api/tthg27/*`); **`ihg27`** hub entry retired → **hidden** |
| D-21 | Store master | Energizer-supplied TTHG list → `tthg27.stores` (dev may use placeholder) |
| D-22 | Pricing CSV | Do not auto-correct discrepancies; track in data validation register |
| D-23 | Email / order forward | Reuse Metcash confirmation patterns for TTHG fork |
| D-24 | Dashboard | TTHG-filtered reporting on shared Metcash stack or TTHG schema queries |
| D-25 | Kiosk auth | Bundled: same OTP as iPad; floor kiosk session reset after thank-you (Phase 4) |
| D-26 | Delivery sequence | **iPad complete first**; kiosk starts only after iPad scope signed off |

## External dependencies (not blocking Phase 1–2 dev)

| ID | Owner | Item |
|----|-------|------|
| E-01 | Energizer | Final **TTHG store master** |
| E-02 | Energizer | **Pricing / CSV sign-off** (HTH TBC, line totals) |
| E-03 | Energizer | **Branding & product photography** |