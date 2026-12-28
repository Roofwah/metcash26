import { CHANNEL } from '../config/channel';
import { DEFAULT_DROP_MONTH, DROP_MONTH_OPTIONS, normalizeDropMonth } from '../constants/dropMonths';

export type MinOrderCartLine = {
  cost: string;
  quantity: number;
  dropMonths?: string[];
  splitBundle?: boolean;
  chooseNBundle?: boolean;
  lineDetails?: { cost: string; quantity: number }[];
};

type DropMonthTotals = Record<string, number>;

function lineExGst(item: MinOrderCartLine): number {
  if (item.splitBundle || item.chooseNBundle) {
    return (item.lineDetails || []).reduce(
      (s, l) => s + (parseFloat(l.cost || '0') || 0) * (l.quantity || 0),
      0,
    );
  }
  const unit = parseFloat(item.cost || '0') || 0;
  const qty = Math.max(0, Number(item.quantity) || 0);
  return unit * qty;
}

/** Sum of all cart lines (ex GST). */
export function cartTotalExGst(cartItems: MinOrderCartLine[]): number {
  return cartItems.reduce((sum, item) => sum + lineExGst(item), 0);
}

export function formatExGstAud(amount: number): string {
  return `$${amount.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Label for offers header cart control, e.g. `Cart (2) · $1,045.00 ex GST`. */
export function formatOffersCartLabel(cartItemCount: number, cartItems: MinOrderCartLine[]): string {
  if (cartItemCount <= 0) return '›';
  const total = cartTotalExGst(cartItems);
  return `Cart (${cartItemCount}) · ${formatExGstAud(total)} ex GST`;
}

export function totalsExGstByDropMonth(cartItems: MinOrderCartLine[]): DropMonthTotals {
  const totals: DropMonthTotals = {};
  for (const item of cartItems) {
    if (item.splitBundle || item.chooseNBundle) {
      const lineTotal = lineExGst(item);
      const qty = Math.max(1, Number(item.quantity) || 1);
      const perBundle = lineTotal / qty;
      const months =
        item.dropMonths && item.dropMonths.length >= qty
          ? item.dropMonths
          : Array(qty).fill(item.dropMonths?.[0] || DEFAULT_DROP_MONTH);
      for (let i = 0; i < qty; i += 1) {
        const month = normalizeDropMonth(months[i]);
        totals[month] = (totals[month] || 0) + perBundle;
      }
      continue;
    }
    const unitCost = parseFloat(item.cost || '0') || 0;
    const qty = Math.max(0, Number(item.quantity) || 0);
    const months =
      item.dropMonths && item.dropMonths.length >= qty
        ? item.dropMonths
        : Array(qty).fill(item.dropMonths?.[0] || DEFAULT_DROP_MONTH);
    for (let i = 0; i < qty; i += 1) {
      const month = normalizeDropMonth(months[i]);
      totals[month] = (totals[month] || 0) + unitCost;
    }
  }
  return totals;
}

export function sortedDropMonthKeys(byMonth: DropMonthTotals): string[] {
  const known = DROP_MONTH_OPTIONS.map((o) => o.value);
  return Object.keys(byMonth).sort((a, b) => {
    const ia = known.indexOf(a as (typeof known)[number]);
    const ib = known.indexOf(b as (typeof known)[number]);
    if (ia === -1 && ib === -1) return a.localeCompare(b);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
}

export function dropMonthShortLabel(month: string): string {
  return DROP_MONTH_OPTIONS.find((o) => o.value === month)?.label ?? month.slice(0, 3).toUpperCase();
}

export function validateMinOrderPerDrop(
  cartItems: MinOrderCartLine[],
  minExGst = CHANNEL.minOrderExGstAud,
): { ok: true; byMonth: DropMonthTotals } | { ok: false; message: string; byMonth: DropMonthTotals } {
  const byMonth = totalsExGstByDropMonth(cartItems);
  const failing = Object.entries(byMonth).filter(([, v]) => v < minExGst);
  if (failing.length === 0) return { ok: true, byMonth };
  const detail = failing
    .map(([m, v]) => `${dropMonthShortLabel(m)} ${formatExGstAud(v)} (min ${formatExGstAud(minExGst)})`)
    .join('; ');
  return {
    ok: false,
    message: `Each delivery month needs at least ${formatExGstAud(minExGst)} ex GST — ${detail}`,
    byMonth,
  };
}