// Budget-pace maths behind the dashboard's month curve. Pure so it can be
// unit-tested; everything here is derived on read and never stored.
import { formatAmount } from "@/lib/format";

export interface DatedAmount {
  /** ISO date or datetime; expenses are stored at UTC midnight of their calendar day. */
  date: string;
  amount: number;
}

export interface CurvePoint {
  day: number;
  /** Total spent from the 1st up to and including `day`. */
  total: number;
}

export interface MonthPace {
  daysInMonth: number;
  /** Day of month for "today", or null when viewing a past or future month. */
  todayDay: number | null;
  points: CurvePoint[];
  total: number;
  budget: number | null;
  /** Budget minus spend; negative when over. Null without a budget. */
  remaining: number | null;
  /** What can still be spent per day, today included. Null unless it's the current month and within budget. */
  perDay: number | null;
}

export function daysInMonth(month: string): number {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon, 0)).getUTCDate();
}

/** Running total for each day from the 1st to `lastDay`. */
function cumulativePoints(expenses: DatedAmount[], lastDay: number): CurvePoint[] {
  const byDay = new Map<number, number>();
  for (const { date, amount } of expenses) {
    const day = Number(date.substring(8, 10));
    byDay.set(day, (byDay.get(day) ?? 0) + amount);
  }
  let total = 0;
  return Array.from({ length: lastDay }, (_, i) => {
    total += byDay.get(i + 1) ?? 0;
    return { day: i + 1, total };
  });
}

interface Input {
  month: string; // YYYY-MM
  today: string; // YYYY-MM-DD
  expenses: DatedAmount[];
  budget: number | null;
}

export function buildMonthPace({ month, today, expenses, budget }: Input): MonthPace {
  const monthExpenses = expenses.filter((e) => e.date.startsWith(month));
  const length = daysInMonth(month);
  const todayDay = today.startsWith(month) ? Number(today.substring(8, 10)) : null;

  // Expenses can be dated ahead of today; the curve must still reach them or it
  // would end below the total printed above it.
  const lastExpenseDay = Math.max(0, ...monthExpenses.map((e) => Number(e.date.substring(8, 10))));
  const lastDay = todayDay === null ? length : Math.max(todayDay, lastExpenseDay);

  const points = cumulativePoints(monthExpenses, lastDay);
  const total = points[points.length - 1].total;
  const remaining = budget === null ? null : budget - total;
  const canPace = remaining !== null && remaining >= 0 && todayDay !== null;

  return {
    daysInMonth: length,
    todayDay,
    points,
    total,
    budget,
    remaining,
    perDay: canPace ? Math.floor(remaining / (length - todayDay + 1)) : null,
  };
}

/** The sentence under the month's total. */
export function describePace(pace: MonthPace, currency: string): string {
  const { budget, remaining, perDay, todayDay, daysInMonth: length, total } = pace;
  if (budget === null || remaining === null) {
    if (total === 0) return todayDay === null ? "Nothing spent" : "Nothing spent this month yet";
    return todayDay === null ? "total spent" : "spent so far this month";
  }
  if (total === 0 && todayDay === null) return "Nothing spent";
  const budgetText = formatAmount(budget, currency);
  if (remaining < 0) return `${formatAmount(-remaining, currency)} over your ${budgetText} budget`;
  if (perDay === null) return `${formatAmount(remaining, currency)} under your ${budgetText} budget`;
  const left = formatAmount(perDay, currency);
  return todayDay === length
    ? `of ${budgetText}, with ${left} left for today`
    : `of ${budgetText}, with ${left} a day left`;
}
