# TTHG 27 — Data validation register

**Source file (dev):** `channels/tthg27/data/offers.csv`  
**Do not** modify financial fields without Energizer sign-off (D-22).

| ID | Offer / row | Field | Issue | Status |
|----|-------------|-------|-------|--------|
| V-01 | Energizer Max AAA 10pk | HTH Code | `TBC` | Open — Energizer |
| V-02 | Jelly Belly Tutti Frutti | Reg Total Cost | 80.83 vs Bubblegum 101.04 (same unit costs) | Open — likely typo |
| V-03 | Jelly Belly Tutti Frutti | Expo Total | 80.83 vs 24×3.37=80.88 | Open — rounding |
| V-04 | Dolphin MK7 | Expo Total | 375.34 vs 24×15.64=375.36 | Open — minor |
| V-05 | HEADLIGHT HDL10 | Line totals | Reg 147.20 / Expo 103.04 vs 24×14.17=340.08 expo extension | Open — **major** |
| V-06 | Mini Dolphin | Expo Total | 251.42 vs 24×10.48=251.52 | Open — minor |
| V-07 | Specialty SKUs | Save % | 0% (Expo = Reg) | Open — confirm intentional |
| V-08 | All rows | Min Order Value | 500 in CSV; enforcement in Phase 3/5 | Dev task |
| E-01 | Store master | — | Pending Energizer file | External |