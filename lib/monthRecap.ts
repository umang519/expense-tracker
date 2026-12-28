// What the shareable monthly recap card says. Pure so it can be unit-tested;
// the drawing lives in components/recap/drawRecap.ts.
import { daysInMonth } from "@/lib/monthPace";
import type { PopulatedExpense } from "@/lib/types";

const MAX_NAMED_CATEGORIES = 4;
const OTHER_COLOR = "#a99fbd";

export interface RecapShare {
  name: string;
  color: string;
  total: number;
  /** Whole-number percentage as text, "<1%" for slivers. */
  percent: string;
}

export interface MonthRecap {
  total: number;
  /** Largest first; anything past the fourth is folded into "Other". */
  shares: RecapShare[];
  /** Days without an entry since the month's first expense. */
  noSpendDays: number;
}

function percentText(part: number, total: number): string {
  const percent = Math.round((part / total) * 100);
  return percent === 0 ? "<1%" : `${percent}%`;
}

function countNoSpendDays(month: string, today: string, spentDays: Set<number>): number {
  const lastDay = today.startsWith(month) ? Number(today.substring(8, 10)) : daysInMonth(month);
  // Starting at the first expense avoids crediting days before someone began tracking.
  let count = 0;
  for (let day = Math.min(...spentDays); day <= lastDay; day++) {
    if (!spentDays.has(day)) count++;
  }
  return count;
}

interface Input {
  month: string; // YYYY-MM
  today: string; // YYYY-MM-DD
  expenses: PopulatedExpense[];
}

/** Null when there is nothing to recap. */
export function buildMonthRecap({ month, today, expenses }: Input): MonthRecap | null {
  if (expenses.length === 0) return null;

  const byCategory = new Map<string, { name: string; color: string; total: number }>();
  for (const { categoryId: category, amount } of expenses) {
    const entry = byCategory.get(category._id) ?? { name: category.name, color: category.color, total: 0 };
    entry.total += amount;
    byCategory.set(category._id, entry);
  }
  const sorted = [...byCategory.values()].sort((a, b) => b.total - a.total);
  const total = sorted.reduce((sum, c) => sum + c.total, 0);

  const rest = sorted.slice(MAX_NAMED_CATEGORIES);
  const named = sorted.slice(0, MAX_NAMED_CATEGORIES);
  if (rest.length > 0) {
    named.push({ name: "Other", color: OTHER_COLOR, total: rest.reduce((sum, c) => sum + c.total, 0) });
  }

  return {
    total,
    shares: named.map((c) => ({ ...c, percent: percentText(c.total, total) })),
    noSpendDays: countNoSpendDays(month, today, new Set(expenses.map((e) => Number(e.date.substring(8, 10))))),
  };
}
