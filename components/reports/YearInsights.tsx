import { formatAmount } from "@/lib/format";
import type { YearFigures } from "@/lib/yearReport";
import type { YearlySummary } from "@/lib/data/summary";

function shortDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function Insight({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-app-muted">{label}</dt>
      <dd className="truncate text-[15px] font-semibold text-app-ink">{value}</dd>
      <dd className="line-clamp-2 text-[13px] text-app-muted">{detail}</dd>
    </div>
  );
}

interface Props {
  data: YearlySummary;
  figures: YearFigures;
  currency: string;
}

export default function YearInsights({ data, figures, currency }: Props) {
  const { highest, lowest } = figures;
  const top = data.categories[0];
  const biggest = data.biggestExpense;

  return (
    <section aria-labelledby="year-highlights">
      <h2 id="year-highlights" className="mb-3 text-base font-semibold text-app-ink">Highlights</h2>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-2xl bg-app-field p-4">
        {top && (
          <Insight label="Top category" value={top.name} detail={`${top.percentage}% of the year`} />
        )}
        {biggest && (
          <Insight
            label="Biggest expense"
            value={formatAmount(biggest.amount, currency)}
            detail={`${biggest.note || biggest.categoryName}, ${shortDate(biggest.date)}`}
          />
        )}
        {highest && <Insight label="Highest month" value={highest.label} detail={formatAmount(highest.total, currency)} />}
        {lowest && <Insight label="Lowest month" value={lowest.label} detail={formatAmount(lowest.total, currency)} />}
      </dl>
    </section>
  );
}
