import HeroHeader from "@/components/HeroHeader";
import MonthBars from "./MonthBars";
import { formatAmount } from "@/lib/format";
import type { YearFigures } from "@/lib/yearReport";
import type { YearlySummary } from "@/lib/data/summary";

interface Props {
  year: number;
  currentYear: number;
  onYearChange: (year: number) => void;
  currency: string;
  /** Undefined while the year loads. */
  data: YearlySummary | undefined;
  figures: YearFigures;
  selectedMonth: number | null;
  onSelectMonth: (month: number) => void;
}

const YEAR_BUTTON =
  "flex h-11 w-11 items-center justify-center rounded-full text-2xl text-app-hero-muted disabled:opacity-0";

function averageText(figures: YearFigures, currency: string): string {
  const count = figures.activeMonths.length;
  if (count === 0) return "Nothing spent";
  if (count === 1) return `spent in ${figures.activeMonths[0].label}`;
  return `spent, about ${formatAmount(figures.average, currency)} a month`;
}

export default function YearHero({
  year,
  currentYear,
  onYearChange,
  currency,
  data,
  figures,
  selectedMonth,
  onSelectMonth,
}: Props) {
  return (
    <HeroHeader>
      <h1 className="sr-only">Reports</h1>
      <div role="group" aria-label="Change year" className="-mx-3 flex items-center justify-between">
        <button type="button" onClick={() => onYearChange(year - 1)} aria-label={`Show ${year - 1}`} className={YEAR_BUTTON}>
          ‹
        </button>
        <p aria-live="polite" className="text-base font-semibold">{year}</p>
        <button
          type="button"
          onClick={() => onYearChange(year + 1)}
          disabled={year >= currentYear}
          aria-label={`Show ${year + 1}`}
          className={YEAR_BUTTON}
        >
          ›
        </button>
      </div>

      {data ? (
        <>
          <p
            data-testid="year-total"
            className="mt-3 text-[2.75rem] font-semibold leading-[1.2] tracking-[-0.03em]"
          >
            {formatAmount(data.grandTotal, currency)}
          </p>
          <p className="mt-0.5 text-[15px] leading-snug text-app-hero-muted">{averageText(figures, currency)}</p>
          {data.grandTotal > 0 && (
            <MonthBars
              months={data.months}
              currency={currency}
              selectedMonth={selectedMonth}
              onSelect={onSelectMonth}
            />
          )}
        </>
      ) : (
        <div aria-busy="true" className="h-[232px]" />
      )}
    </HeroHeader>
  );
}
