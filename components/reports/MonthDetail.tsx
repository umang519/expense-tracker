import Link from "next/link";
import CategoryBar from "@/components/CategoryBar";
import RecapButton from "@/components/recap/RecapButton";
import { formatAmount, monthLabel } from "@/lib/format";
import type { YearlyMonthRow } from "@/lib/data/summary";

interface Props {
  /** YYYY-MM */
  month: string;
  row: YearlyMonthRow;
  currency: string;
}

const ACTION = "flex h-11 flex-1 items-center justify-center rounded-2xl bg-app-field text-sm font-semibold text-app-ink";

/** The month picked in the bar chart. */
export default function MonthDetail({ month, row, currency }: Props) {
  return (
    <section aria-label={monthLabel(month)}>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-base font-semibold text-app-ink">{monthLabel(month)}</h2>
        <p className="text-base font-semibold text-app-ink">{formatAmount(row.total, currency)}</p>
      </div>
      <CategoryBar categories={row.categories} />
      <ul className="mt-3 space-y-2">
        {row.categories.map((c) => (
          <li key={c.categoryId} className="flex items-center gap-2 text-sm">
            <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
            <span className="min-w-0 flex-1 truncate text-app-muted">{c.name}</span>
            <span className="font-semibold tabular-nums text-app-ink">{formatAmount(c.total, currency)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2">
        <Link href={`/month/${month}`} className={ACTION}>
          See expenses
        </Link>
        <RecapButton month={month} currency={currency} className={ACTION} />
      </div>
      <a
        href={`/api/expenses/export?month=${month}`}
        download
        className="mt-1 flex h-11 items-center justify-center text-sm font-semibold text-app-accent"
      >
        Download {row.label} as CSV
      </a>
    </section>
  );
}
