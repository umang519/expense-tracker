// What the Recurring screen shows about each entry. All dates are UTC midnight
// of their calendar day, like the stored ones.
import { getDueDates, parseYmd, type RecurringFrequency } from "@/lib/recurring";
import type { RecurringEntry } from "@/lib/types";

const DAY_MS = 24 * 60 * 60 * 1000;
// The longest gap between two dates of any schedule (monthly).
const LONGEST_GAP_DAYS = 31;

export type RecurringStatus = "active" | "paused" | "ended";

export interface RecurringRow {
  entry: RecurringEntry;
  status: RecurringStatus;
  /** The first date after today; null once the schedule has ended. */
  nextDate: Date | null;
  /** For a paused entry, how many expenses resuming it would log straight away. */
  missed: number;
}

export interface MonthOutlook {
  total: number;
  /** The part of the total that falls after today. */
  upcoming: number;
}

function toDate(iso: string | null): Date | null {
  return iso ? new Date(iso) : null;
}

function nextDueDate(entry: RecurringEntry, today: Date): Date | null {
  const start = new Date(entry.startDate);
  const from = Math.max(start.getTime(), today.getTime());
  const horizon = new Date(from + LONGEST_GAP_DAYS * DAY_MS);
  return getDueDates(entry.frequency, start, toDate(entry.endDate), today, horizon)[0] ?? null;
}

function toRow(entry: RecurringEntry, today: Date): RecurringRow {
  const nextDate = nextDueDate(entry, today);
  if (!nextDate) return { entry, status: "ended", nextDate, missed: 0 };
  if (entry.isActive) return { entry, status: "active", nextDate, missed: 0 };
  const missed = getDueDates(
    entry.frequency, new Date(entry.startDate), toDate(entry.endDate), toDate(entry.lastGeneratedDate), today
  ).length;
  return { entry, status: "paused", nextDate, missed };
}

/** Every entry with its status, soonest next date first. `today` is YYYY-MM-DD. */
export function recurringRows(entries: RecurringEntry[], today: string): RecurringRow[] {
  const day = parseYmd(today);
  return entries
    .map((entry) => toRow(entry, day))
    .sort((a, b) => (a.nextDate?.getTime() ?? Infinity) - (b.nextDate?.getTime() ?? Infinity) || 0);
}

/** What the entries that aren't paused add up to in the month containing `today`. */
export function monthOutlook(entries: RecurringEntry[], today: string): MonthOutlook {
  const day = parseYmd(today);
  const beforeMonth = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 0));
  const monthEnd = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 0));
  let total = 0;
  let upcoming = 0;
  for (const entry of entries) {
    if (!entry.isActive) continue;
    const dates = getDueDates(
      entry.frequency, new Date(entry.startDate), toDate(entry.endDate), beforeMonth, monthEnd
    );
    total += dates.length * entry.amount;
    upcoming += dates.filter((date) => date > day).length * entry.amount;
  }
  return { total, upcoming };
}

function ordinal(n: number): string {
  if (n >= 11 && n <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** Spells out which days a schedule lands on, e.g. "On the 5th of every month". */
export function describeRepeat(frequency: RecurringFrequency, startDate: string): string {
  if (frequency === "weekdays") return "Monday to Friday, skipping weekends";
  if (!startDate) return "The start date sets the day";
  const start = parseYmd(startDate);
  if (frequency === "weekly") {
    return `Every ${start.toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })}`;
  }
  const day = start.getUTCDate();
  const shortMonths = day > 28 ? ", or the last day of shorter months" : "";
  return `On the ${ordinal(day)} of every month${shortMonths}`;
}
