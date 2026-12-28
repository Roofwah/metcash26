import { CHANNEL } from './config/channel';

const configuredApiBaseRaw = (process.env.REACT_APP_API_URL || '').trim();
const browserDefaultBase =
  typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5001';

function resolveApiBase(raw: string): string {
  if (!raw) return browserDefaultBase;
  const looksAbsolute = /^https?:\/\//i.test(raw);
  const looksRelative = raw.startsWith('/');
  if (!looksAbsolute && !looksRelative) {
    // Ignore malformed values (e.g. tokens/hashes accidentally pasted as URL)
    return browserDefaultBase;
  }
  try {
    return new URL(raw, browserDefaultBase).origin + new URL(raw, browserDefaultBase).pathname.replace(/\/$/, '');
  } catch {
    return browserDefaultBase;
  }
}

export const API_BASE = resolveApiBase(configuredApiBaseRaw);

export function apiUrl(path: string): string {
  const base = API_BASE.replace(/\/$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
}

/** TTHG shared offers API on Metcash host. */
export function offersUrl(offerId?: string): string {
  if (!offerId) return apiUrl(CHANNEL.offersApiPath);
  const sep = CHANNEL.offersApiPath.endsWith('/') ? '' : '/';
  return apiUrl(`${CHANNEL.offersApiPath}${sep}${encodeURIComponent(offerId)}`);
}

export function saveOrderUrl(): string {
  return apiUrl(CHANNEL.saveOrderApiPath);
}

const reportingPrefix = (CHANNEL.reportingApiPrefix || '/api/tthg27').replace(/\/$/, '');

/** Metcash-convention dashboard routes under `/api/tthg27/dashboard`. */
export function tthgReportingUrl(segment?: string): string {
  if (!segment) return apiUrl(`${reportingPrefix}/dashboard`);
  const seg = segment.replace(/^\//, '');
  return apiUrl(`${reportingPrefix}/dashboard/${seg}`);
}

export function tthgOrdersByStoreSummaryUrl(params: {
  storeId?: string;
  storeName?: string;
}): string {
  const q = new URLSearchParams();
  if (params.storeId) q.set('storeId', params.storeId);
  else if (params.storeName) q.set('storeName', params.storeName);
  return apiUrl(`${reportingPrefix}/orders-by-store-summary?${q.toString()}`);
}

export function tthgStoreUrl(storeNumber: string): string {
  const base = CHANNEL.storeApiPrefix.replace(/\/$/, '');
  return apiUrl(`${base}/${encodeURIComponent(storeNumber)}`);
}

const TTHG_STORES_PREFIX = '/api/tthg27/stores';

export function tthgStoreStatesUrl(): string {
  return apiUrl(`${TTHG_STORES_PREFIX}/states`);
}

export function tthgStoreSuburbsUrl(state: string): string {
  return apiUrl(`${TTHG_STORES_PREFIX}/suburbs?state=${encodeURIComponent(state)}`);
}

export function tthgStoreAccountsUrl(state: string, suburb: string): string {
  const q = new URLSearchParams({ state, suburb });
  return apiUrl(`${TTHG_STORES_PREFIX}/accounts?${q.toString()}`);
}

export interface StoreData {
  storeNo: string;
  storeName: string;
  banner: string;
  overall: string;
  automotive: string;
  energyStorage: string;
  lighting: string;
  specialOrderHardware: string;
  /** When known (mcash picker or store API + mcash match) */
  address?: string;
  suburb?: string;
  state?: string;
  pcode?: string;
  /** Metcash store id from mcash26.csv (Storeid column) — sent as order store_code */
  storeId?: string;
  /** RANK from mcash26.csv (sort / reporting) */
  storeRank?: number | null;
  /** Group from mcash26.csv — owner / group name */
  ownerGroup?: string;
  /** MSO path: which group was selected in the wizard (for labels / nav) */
  msoGroup?: string;
}
