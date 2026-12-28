/** TTHG 27 iPad — channel flags (forked from Metcash 26). */
export const CHANNEL = {
  id: 'tthg27',
  orderChannel: 'tthg27_ipad' as const,
  minOrderExGstAud: 500,
  enableMso: false,
  enableSpinToWin: false,
  enablePresentation: false,
  enableDashboard: true,
  /** TTHG-only reporting (Postgres schema tthg27 — not Metcash public.orders). */
  reportingApiPrefix: '/api/tthg27',
  offersApiPath: '/api/tthg27/offers',
  saveOrderApiPath: '/api/tthg27/save-order',
  /** Legacy IHG-shaped offers — skip Metcash bundle expansion on submit. */
  legacyRangeOffers: true,
  /** State → suburb → account from ihg26stores.csv (sales reps rarely know store #). */
  storeIdentifyMode: 'ihg_geo' as 'ihg_geo' | 'ihg_store_number' | 'mcash_geo',
  storeApiPrefix: '/api/tthg27/store',
  homeTitle: 'Hardware & Tools Expo 2027',
  homeHeroFile: 'tthg27-expo27-home.png',
  homeCollageFile: 'products/collage.png',
  publicBase: process.env.PUBLIC_URL || '',
};

export function publicAsset(path: string): string {
  const base = CHANNEL.publicBase.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
}