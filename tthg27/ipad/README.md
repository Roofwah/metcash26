# TTHG 27 — iPad application

Fork of **Metcash 26** at `frontend/` (Metcash iPad UX).

| Topic | Implementation |
|-------|----------------|
| API | `/api/tthg27/offers`, `/api/tthg27/save-order` |
| Auth / stores | Shared Metcash `/api/auth/*`, `/api/mcash-stores` (until E-01 TTHG master) |
| Drops | March / May / July (`src/constants/dropMonths.ts`) |
| Min order | $500 ex GST per drop (`src/utils/minOrderByDrop.ts`) |
| MSO / spin | Disabled (`src/config/channel.ts`) |
| Home hero | `public/tthg27-expo27-home.png` |

**Dev:**

```bash
cd channels/tthg27/ipad
npm run install-all
npm start          # http://localhost:3005 (proxy → Metcash :5001)
npm run build      # served at /tthg27/ipad when Metcash bundle is built
```

**Do not modify** `channels/metcash26/` in place.