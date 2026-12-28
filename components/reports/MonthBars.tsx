import { formatAmount } from "@/lib/format";
import type { YearlyMonthRow } from "@/lib/data/summary";

const PLOT_HEIGHT = 112;
const MIN_BAR_HEIGHT = 3; // keeps a very small month visible next to a large one

interface Props {
  months: YearlyMonthRow[];
  currency: string;
  selectedMonth: number | null;
  onSelect: (month: number) => void;
}

/**
 * Spend per month, one tappable bar each. A single colour on purpose: category
 * colours are chosen by the user, so stacking them can't be kept legible. The
 * selected month's split is listed below the chart instead.
 */
export default function MonthBars({ months, currency, selectedMonth, onSelect }: Props) {
  const highest = Math.max(...months.map((m) => m.total));

  return (
    <div role="group" aria-label="Spending by month" className="-mx-1 mt-5 flex">
      {months.map((m) => {
        const selected = m.month === selectedMonth;
        const height = m.total === 0 ? 0 : Math.max((m.total / highest) * PLOT_HEIGHT, MIN_BAR_HEIGHT);
        return (
          <button
            key={m.month}
            type="button"
            disabled={m.total === 0}
            aria-pressed={selected}
            aria-label={`${m.label}, ${formatAmount(m.total, currency)}`}
            onClick={() => onSelect(m.month)}
            className="group min-w-0 flex-1 rounded-lg"
          >
            <span className="flex items-end justify-center border-b border-app-hero-control" style={{ height: PLOT_HEIGHT }}>
              <span
                className={`w-full max-w-4 rounded-t transition-colors ${
                  selected ? "bg-app-hero-ink" : "bg-app-hero-pace group-hover:bg-app-hero-line"
                }`}
                style={{ height }}
              />
            </span>
            <span
              className={`mt-1.5 block text-center text-[11px] ${
                selected ? "font-bold text-app-hero-ink" : "text-app-hero-muted"
              }`}
            >
              {m.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
