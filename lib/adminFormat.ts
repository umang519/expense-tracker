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

/** "2 Dec 2026", or the fallback for a missing date. */
export function formatAdminDate(iso: string | null, fallback = "—"): string {
  return iso ? DATE_FORMAT.format(new Date(iso)) : fallback;
}

/** "2 Dec 2026, 03:27 pm" (IST), or the fallback for a missing date. */
export function formatAdminDateTime(iso: string | null, fallback = "—"): string {
  return iso ? DATE_TIME_FORMAT.format(new Date(iso)) : fallback;
}
