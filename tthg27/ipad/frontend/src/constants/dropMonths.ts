/** TTHG 27 delivery drops — stored as full month names (Postgres TO_DATE compatible). */
export const DROP_MONTH_OPTIONS = [
  { value: 'March', label: 'MAR' },
  { value: 'May', label: 'MAY' },
  { value: 'July', label: 'JUL' },
] as const;

export const DEFAULT_DROP_MONTH: (typeof DROP_MONTH_OPTIONS)[number]['value'] = 'March';

export function normalizeDropMonth(value: string | undefined): string {
  if (!value) return DEFAULT_DROP_MONTH;
  if (DROP_MONTH_OPTIONS.some((o) => o.value === value)) return value;
  const upper = String(value).trim();
  const byLabel = DROP_MONTH_OPTIONS.find((o) => o.label === upper.toUpperCase());
  if (byLabel) return byLabel.value;
  return DEFAULT_DROP_MONTH;
}