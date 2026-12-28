import { formatAmount } from "@/lib/format";
import type { YearlyCategoryTotal } from "@/lib/data/summary";

interface Props {
  categories: YearlyCategoryTotal[];
  currency: string;
}

export default function YearCategories({ categories, currency }: Props) {
  const largest = categories[0].total; // sorted by the server, largest first

  return (
    <section aria-labelledby="year-categories">
      <h2 id="year-categories" className="mb-3 text-base font-semibold text-app-ink">Where it went</h2>
      <ul className="space-y-4">
        {categories.map((c) => (
          <li key={c.categoryId}>
            <div className="flex items-baseline justify-between gap-3 text-[15px]">
              <span className="min-w-0 truncate text-app-ink">{c.name}</span>
              <span className="font-semibold tabular-nums text-app-ink">{formatAmount(c.total, currency)}</span>
            </div>
            <div aria-hidden="true" className="my-1.5 h-1.5 rounded-full bg-app-line">
              <div
                className="h-full min-w-1.5 rounded-full"
                style={{ width: `${(c.total / largest) * 100}%`, backgroundColor: c.color }}
              />
            </div>
            <p className="flex justify-between text-[13px] text-app-muted">
              <span>{c.percentage}% of the year</span>
              <span>about {formatAmount(c.monthlyAvg, currency)} a month</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
