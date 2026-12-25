// Figures the Reports screen derives from the yearly summary. Pure so they can
// be unit-tested.
import type { YearlyMonthRow } from "@/lib/data/summary";

export interface YearFigures {
  /** Months with any spending. */
  activeMonths: YearlyMonthRow[];
  /** Mean spend per active month; 0 when there are none. */
  average: number;
  highest: YearlyMonthRow | null;
  /** Null until two finished months can be compared. */
  lowest: YearlyMonthRow | null;
}

/** "2026", 3 -> "2026-03" */
export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/**
 * @param thisMonth YYYY-MM. Left out of "lowest": a month still in progress
 * would nearly always win it.
 */
export function yearFigures(year: number, months: YearlyMonthRow[], thisMonth: string): YearFigures {
  const activeMonths = months.filter((m) => m.total > 0);
  const finished = activeMonths.filter((m) => monthKey(year, m.month) < thisMonth);
  const total = activeMonths.reduce((sum, m) => sum + m.total, 0);

  return {
    activeMonths,
    average: activeMonths.length > 0 ? Math.round(total / activeMonths.length) : 0,
    highest: activeMonths.length > 0 ? activeMonths.reduce((a, b) => (b.total > a.total ? b : a)) : null,
    lowest: finished.length > 1 ? finished.reduce((a, b) => (b.total < a.total ? b : a)) : null,
  };
}
