"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { formatAmount } from "@/lib/format";
import { clientFetch } from "@/lib/client-fetch";
import AddExpenseSheet from "@/components/AddExpenseSheet";

// Recharts is a large dependency that's only needed once summary data has
// loaded; dynamic-importing it keeps it out of the initial JS payload for
// the dashboard/month pages.
const MonthDonutChart = dynamic(() => import("./charts/MonthDonutChart"), {
  ssr: false,
  loading: () => <div className="h-40 bg-gray-50 dark:bg-gray-800/50 rounded-xl animate-pulse" />,
});

interface BudgetRef {
  _id: string;
  amount: number;
}

interface CategoryRow {
  categoryId: string;
  name: string;
  color: string;
  total: number;
  percentage: number;
  budget: BudgetRef | null;
}

interface GroupRow extends CategoryRow {
  icon: string | null;
  directTotal: number;
  children: CategoryRow[];
}

interface Summary {
  total: number;
  overallBudget: BudgetRef | null;
  categories: CategoryRow[];
  // Missing on responses cached before subcategories shipped.
  groups?: GroupRow[];
}

// Without `groups`, every category is its own group — the pre-subcategory view.
function groupsOf(data: Summary): GroupRow[] {
  return data.groups ?? data.categories.map((c) => ({ ...c, icon: null, directTotal: c.total, children: [] }));
}

async function fetchSummary(month: string): Promise<Summary> {
  const res = await clientFetch(`/api/summary/monthly?month=${month}`);
  if (!res.ok) throw new Error("Failed to load summary");
  return res.json();
}

function budgetBarColor(spent: number, budget: number): string {
  const pct = spent / budget;
  if (pct >= 1) return "#ef4444";   // red — over
  if (pct >= 0.8) return "#f97316"; // orange — warning
  return "";                         // empty = use category color
}

function budgetStatus(spent: number, budget: number, currency: string) {
  if (spent > budget) {
    return { text: `Over by ${formatAmount(spent - budget, currency)}`, color: "text-red-500 dark:text-red-400" };
  }
  if (spent >= budget * 0.8) {
    return { text: `${formatAmount(budget - spent, currency)} left`, color: "text-orange-500" };
  }
  return { text: `${formatAmount(budget - spent, currency)} left`, color: "text-gray-400 dark:text-gray-500" };
}

interface Props {
  month: string;
  currency?: string;
  initialData?: Summary;
  isNewUser?: boolean;
}

export default function MonthSummary({ month, currency = "INR", initialData, isNewUser = false }: Props) {
  const [addOpen, setAddOpen] = useState(false);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["summary", "monthly", month],
    queryFn: () => fetchSummary(month),
    staleTime: 30_000,
    initialData,
  });

  // Skeleton only when there's nothing to show yet. A background refetch (after
  // every add/edit/delete) keeps the current numbers on screen until the new
  // ones arrive, instead of blanking the card.
  if (isLoading) {
    return (
      <div className="space-y-3 mb-4">
        <div className="h-32 bg-gray-100 dark:bg-gray-800 rounded-2xl animate-pulse" />
        <div className="h-24 bg-gray-100 dark:bg-gray-800 rounded-2xl animate-pulse" />
      </div>
    );
  }

  // A failed background refetch keeps the last good data — only show the error
  // when there's nothing else to show.
  if (isError && !data) {
    return (
      <div className="mb-4 bg-white dark:bg-gray-900 rounded-2xl border border-red-100 dark:border-red-900/50 p-6 text-center">
        <p className="text-sm text-red-500 dark:text-red-400">Could not load summary. Try refreshing.</p>
      </div>
    );
  }

  if (!data || data.total === 0) {
    if (isNewUser) {
      return (
        <div className="mb-4 bg-white dark:bg-gray-900 rounded-2xl border border-dashed border-violet-200 dark:border-violet-800/60 p-7 text-center">
          <p className="text-gray-700 dark:text-gray-300 text-sm font-medium mb-1">
            No expenses logged yet
          </p>
          <p className="text-gray-400 dark:text-gray-500 text-xs mb-4">
            Log your first one — it takes under 5 seconds.
          </p>
          <button
            onClick={() => setAddOpen(true)}
            className="bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition-colors"
          >
            Log your first expense
          </button>
          <AddExpenseSheet isOpen={addOpen} onClose={() => setAddOpen(false)} />
        </div>
      );
    }
    return (
      <div className="mb-4 bg-white dark:bg-gray-900 rounded-2xl border border-dashed border-gray-200 dark:border-gray-700 p-7 text-center">
        <p className="text-gray-400 dark:text-gray-500 text-sm">Nothing spent this month yet</p>
      </div>
    );
  }

  const ob = data.overallBudget;
  const groups = groupsOf(data);
  // A group's budget is checked against its rolled-up total; a subcategory's
  // against its own.
  const overBudgetCategories = groups
    .flatMap((g) => [g, ...g.children])
    .filter((c) => c.budget && c.total > c.budget.amount);

  return (
    <div className="mb-4 space-y-3">
      {/* Overall budget banner — shown only when set */}
      {ob && (
        <div
          className={`rounded-2xl border px-4 py-3 ${
            data.total > ob.amount
              ? "bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-800/60"
              : data.total >= ob.amount * 0.8
              ? "bg-orange-50 dark:bg-orange-500/10 border-orange-200 dark:border-orange-800"
              : "bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
              Monthly budget
            </p>
            <p
              className={`text-xs font-semibold ${
                data.total > ob.amount
                  ? "text-red-500 dark:text-red-400"
                  : data.total >= ob.amount * 0.8
                  ? "text-orange-500"
                  : "text-gray-500 dark:text-gray-400"
              }`}
            >
              {data.total > ob.amount
                ? `Over by ${formatAmount(data.total - ob.amount, currency)}`
                : `${formatAmount(ob.amount - data.total, currency)} left`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.min((data.total / ob.amount) * 100, 100)}%`,
                  backgroundColor:
                    data.total > ob.amount
                      ? "#ef4444"
                      : data.total >= ob.amount * 0.8
                      ? "#f97316"
                      : "#7c3aed",
                }}
              />
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400 shrink-0 w-28 text-right">
              {formatAmount(data.total, currency)} / {formatAmount(ob.amount, currency)}
            </span>
          </div>
        </div>
      )}

      {/* Over-budget alert — categories that exceed their budget */}
      {overBudgetCategories.length > 0 && (
        <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-800/60 rounded-2xl px-4 py-3">
          <p className="text-xs font-semibold text-red-600 dark:text-red-400 mb-1">Over budget</p>
          <p className="text-xs text-red-500 dark:text-red-400">
            {overBudgetCategories.map((c) => c.name).join(", ")}{" "}
            {overBudgetCategories.length === 1 ? "has" : "have"} exceeded the monthly limit.
          </p>
        </div>
      )}

      {/* Total + donut */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4">
        <p className="text-xs font-medium text-gray-400 dark:text-gray-500 uppercase tracking-wide mb-1">
          Total spent
        </p>
        <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-4">
          {formatAmount(data.total, currency)}
        </p>

        <MonthDonutChart categories={groups} currency={currency} />
      </div>

      {/* Per-category breakdown — groups, tap one with subcategories to expand */}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4 space-y-4">
        {groups.map((group) => {
          const expandable = group.children.length > 0;
          const expanded = expandable && expandedGroupId === group.categoryId;
          const row = <BreakdownRow cat={group} currency={currency} icon={group.icon} chevron={expandable ? (expanded ? "▾" : "▸") : null} />;

          return (
            <div key={group.categoryId}>
              {expandable ? (
                <button
                  type="button"
                  onClick={() => setExpandedGroupId(expanded ? null : group.categoryId)}
                  aria-expanded={expanded}
                  className="w-full text-left"
                >
                  {row}
                </button>
              ) : (
                row
              )}
              {expanded && (
                <div className="mt-3 ml-4 pl-3 border-l border-gray-100 dark:border-gray-800 space-y-3">
                  {group.directTotal > 0 && (
                    <BreakdownRow
                      cat={{
                        ...group,
                        name: "General",
                        total: group.directTotal,
                        percentage: data.total > 0 ? Math.round((group.directTotal / data.total) * 100) : 0,
                        budget: null,
                      }}
                      currency={currency}
                      small
                    />
                  )}
                  {group.children.map((child) => (
                    <BreakdownRow key={child.categoryId} cat={child} currency={currency} small />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// One breakdown line: name + amount (or spent/budget) + progress bar. Without
// `icon`/`chevron`/`small` this is the exact markup the breakdown always had.
function BreakdownRow({
  cat,
  currency,
  icon = null,
  chevron = null,
  small = false,
}: {
  cat: CategoryRow;
  currency: string;
  icon?: string | null;
  chevron?: string | null;
  small?: boolean;
}) {
  const hasBudget = cat.budget !== null;
  const barPct = hasBudget
    ? Math.min((cat.total / cat.budget!.amount) * 100, 100)
    : cat.percentage;
  const barColor = hasBudget
    ? budgetBarColor(cat.total, cat.budget!.amount) || cat.color
    : cat.color;
  const status = hasBudget
    ? budgetStatus(cat.total, cat.budget!.amount, currency)
    : null;

  return (
    <>
      <div className="flex items-center gap-2 mb-1">
        {icon ? (
          <span className="w-2.5 text-xs leading-none flex-shrink-0 flex justify-center" aria-hidden="true">{icon}</span>
        ) : (
          <span
            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
            style={{ backgroundColor: cat.color }}
          />
        )}
        <span className={`flex-1 ${small ? "text-xs" : "text-sm"} text-gray-700 dark:text-gray-300`}>
          {cat.name}
          {chevron && <span className="ml-1 text-gray-400 dark:text-gray-500">{chevron}</span>}
        </span>
        {hasBudget ? (
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {formatAmount(cat.total, currency)}
            <span className="text-gray-300 dark:text-gray-600 mx-1">/</span>
            {formatAmount(cat.budget!.amount, currency)}
          </span>
        ) : (
          <>
            <span className="text-xs text-gray-400 dark:text-gray-500">{cat.percentage}%</span>
            <span className={`${small ? "text-xs" : "text-sm"} font-semibold text-gray-800 dark:text-gray-100 w-20 text-right`}>
              {formatAmount(cat.total, currency)}
            </span>
          </>
        )}
      </div>
      <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden ml-4">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${barPct}%`, backgroundColor: barColor }}
        />
      </div>
      {status && (
        <p className={`text-xs mt-0.5 ml-4 ${status.color}`}>{status.text}</p>
      )}
    </>
  );
}
