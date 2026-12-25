// The app's one definition of "today". All users are in India (CLAUDE.md) but
// the server runs in UTC, so the machine's own clock is a day behind between
// midnight and 5:30 am IST. Using a fixed zone also keeps server-rendered and
// client-rendered dates identical.
const DAY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Today's calendar date in India as YYYY-MM-DD. */
export function todayInIndia(now: Date = new Date()): string {
  return DAY_FORMAT.format(now);
}
