# TTHG 27 — Store master (dev)

| File | Status |
|------|--------|
| `ihg26stores.csv` | **Active dev seed** (IHG long-format export — same file as `channels/ihg27/backend/ihg26stores.csv`) |

Loaded at API startup into memory (or `tthg27.stores` when `DATABASE_URL` is set).

**Production:** Replace with Energizer **TTHG store master** (E-01); set `TTHG27_STORES_CSV` or swap this file.

**iPad identify:** `GET /api/tthg27/store/:storeNumber` (6-digit, zero-padded).