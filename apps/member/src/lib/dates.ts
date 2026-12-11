// One US date style everywhere: "Jun 12, 2027" and "Jun 12, 2027, 3:45 PM".
// Always 'en-US' so a browser set to another locale never shows day-first dates.
const ok = (d: Date) => Number.isFinite(d.getTime());

/** "Jun 12, 2027". A bare YYYY-MM-DD day is read at noon UTC so it never slips a day. */
export function usDate(iso: string): string {
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso + 'T12:00:00Z' : iso);
  return ok(d) ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
}

/** "Jun 12, 2027, 3:45 PM" (optionally in a given time zone). */
export function usDateTime(iso: string, timeZone?: string): string {
  const d = new Date(iso);
  if (!ok(d)) return '';
  const o: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' };
  try { return d.toLocaleString('en-US', timeZone ? { ...o, timeZone } : o); } catch { return d.toLocaleString('en-US', o); }
}

/** "Jun 2027". */
export function usMonthYear(iso: string): string {
  const d = new Date(iso);
  return ok(d) ? d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';
}
