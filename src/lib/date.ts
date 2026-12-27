/** Dates from the API are UTC, so they're shown in UTC to keep the stored day. */
export function formatDate(
  value: string | Date,
  locale = 'en-US',
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
): string {
  return new Date(value).toLocaleDateString(locale, { ...options, timeZone: 'UTC' });
}

/** A YYYY-MM month as "Jun 2027". */
export function formatMonth(monthKey: string, locale?: string): string {
  return formatDate(`${monthKey}-01T00:00:00Z`, locale, { month: 'short', year: 'numeric' });
}

/** 27 months as "2 years 3 months". */
export function formatMonths(months: number): string {
  const part = (n: number, unit: string) => (n > 0 ? [`${n} ${unit}${n === 1 ? '' : 's'}`] : []);
  return [...part(Math.floor(months / 12), 'year'), ...part(months % 12, 'month')].join(' ');
}

/** The YYYY-MM month on this device, optionally some months ahead. */
export function localMonthKey(now: Date = new Date(), monthsAhead = 0): string {
  const date = new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}
