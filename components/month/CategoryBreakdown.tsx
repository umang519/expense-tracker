"use client";

import CategoryBar from "@/components/CategoryBar";
import { useMonthSummary } from "./useMonthData";
import { formatAmount } from "@/lib/format";
import type { CategorySummaryRow, MonthlySummary } from "@/lib/data/summary";

const NEAR_LIMIT = 0.8;

interface Props {
  month: string;
  currency: string;
  initialSummary: MonthlySummary;
}

export default function CategoryBreakdown({ month, currency, initialSummary }: Props) {
  const { data = initialSummary } = useMonthSummary(month, initialSummary);
  if (data.categories.length === 0) return null;

  const hasBudgets = data.categories.some((c) => c.budget);

  return (
    <section aria-label="Spending by category" className="mb-6">
      <CategoryBar categories={data.categories} />

      <ul className={hasBudgets ? "mt-4 space-y-3.5" : "mt-4 grid grid-cols-2 gap-x-6 gap-y-3"}>
        {data.categories.map((c) => (
          <CategoryItem key={c.categoryId} category={c} currency={currency} stacked={!hasBudgets} />
        ))}
      </ul>
    </section>
  );
}

interface CategoryItemProps {
  category: CategorySummaryRow;
  currency: string;
  /** Amount under the name: two columns are too narrow for both on one line. */
  stacked: boolean;
}

function CategoryItem({ category, currency, stacked }: CategoryItemProps) {
  const amount = (
    <span className="font-semibold tabular-nums text-app-ink">{formatAmount(category.total, currency)}</span>
  );
  return (
    <li>
      <div className="flex items-center gap-2 text-sm">
        <span
          aria-hidden="true"
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: category.color }}
        />
        <span className="min-w-0 flex-1 truncate text-app-muted">{category.name}</span>
        {!stacked && amount}
      </div>
      {stacked && <p className="ml-[18px] text-[15px]">{amount}</p>}
      {category.budget && (
        <CategoryBudget spent={category.total} budget={category.budget.amount} color={category.color} currency={currency} />
      )}
    </li>
  );
}

interface CategoryBudgetProps {
  spent: number;
  budget: number;
  color: string;
  currency: string;
}

function CategoryBudget({ spent, budget, color, currency }: CategoryBudgetProps) {
  const isOver = spent > budget;
  const isNear = !isOver && spent >= budget * NEAR_LIMIT;
  const tone = isOver ? "font-semibold text-app-danger" : isNear ? "font-semibold text-app-warn" : "text-app-muted";
  const status = isOver
    ? `${formatAmount(spent - budget, currency)} over`
    : `${formatAmount(budget - spent, currency)} left`;

  return (
    <div className="ml-[18px] mt-1.5">
      <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-app-line">
        <div
          className={`h-full rounded-full ${isOver ? "bg-app-danger" : ""}`}
          style={{
            width: `${Math.min((spent / budget) * 100, 100)}%`,
            backgroundColor: isOver ? undefined : color,
          }}
        />
      </div>
      <p className="mt-1 flex justify-between text-xs text-app-muted">
        <span>of {formatAmount(budget, currency)}</span>
        <span className={tone}>{status}</span>
      </p>
    </div>
  );
}
