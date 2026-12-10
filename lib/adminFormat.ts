// Admin pages render on the server, which runs in UTC on Vercel. All users are
// in India (CLAUDE.md), so times are shown in IST rather than server time.
const TIME_ZONE = "Asia/Kolkata";

const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
});
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

const TIME_FORMAT = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});
// Chart day buckets are UTC calendar days ("YYYY-MM-DD", see lib/data/admin.ts),
// so they are formatted in UTC — not IST — to keep each label on its own day.
const CHART_DAY_FORMAT = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const CHART_WEEKDAY_DAY_FORMAT = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "03:27 pm" (IST), or the fallback for a missing date. */
export function formatAdminTime(iso: string | null, fallback = "—"): string {
  return iso ? TIME_FORMAT.format(new Date(iso)) : fallback;
}

/** "9 Dec" or, with `weekday`, "Tue, 9 Dec", for a "YYYY-MM-DD" chart bucket. */
export function formatChartDay(ymd: string, options: { weekday?: boolean } = {}): string {
  const date = new Date(`${ymd}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new RangeError(`Invalid chart day: ${ymd}`);
  return (options.weekday ? CHART_WEEKDAY_DAY_FORMAT : CHART_DAY_FORMAT).format(date);
}

export interface DayGroup<T> {
  /** "2 Dec 2026" in IST — the same string formatAdminDate produces. */
  day: string;
  rows: T[];
}

/**
 * Groups rows into IST calendar days, keeping the input order. Rows must
 * already be sorted by time; a day appears once per contiguous run.
 */
export function groupByAdminDay<T extends { createdAt: string }>(rows: T[]): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const row of rows) {
    const day = formatAdminDate(row.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.rows.push(row);
    else groups.push({ day, rows: [row] });
  }
  return groups;
}

/** "2 Dec 2026", or the fallback for a missing date. */
export function formatAdminDate(iso: string | null, fallback = "—"): string {
  return iso ? DATE_FORMAT.format(new Date(iso)) : fallback;
}

/** "2 Dec 2026, 03:27 pm" (IST), or the fallback for a missing date. */
export function formatAdminDateTime(iso: string | null, fallback = "—"): string {
  return iso ? DATE_TIME_FORMAT.format(new Date(iso)) : fallback;
}
