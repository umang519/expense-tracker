"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { clientFetch } from "@/lib/client-fetch";
import { currentMonth, currentYear } from "@/lib/format";
import { monthKey, yearFigures } from "@/lib/yearReport";
import type { YearlySummary } from "@/lib/data/summary";
import MonthDetail from "./MonthDetail";
import YearCategories from "./YearCategories";
import YearHero from "./YearHero";
import YearInsights from "./YearInsights";
import YearTransactions, { hasTransactions } from "./YearTransactions";

async function fetchYear(year: number): Promise<YearlySummary> {
  const res = await clientFetch(`/api/summary/yearly?year=${year}`);
  if (!res.ok) throw new Error("Failed to load report");
  return res.json();
}

interface Props {
  /** The current year, fetched on the server so the screen opens with data. */
  initialData: YearlySummary;
  currency: string;
}

export default function YearReport({ initialData, currency }: Props) {
  const [year, setYear] = useState(initialData.year);
  const [pickedMonth, setPickedMonth] = useState<number | null>(null);

  const { data, isError, refetch } = useQuery({
    queryKey: ["summary", "yearly", year],
    queryFn: () => fetchYear(year),
    initialData: year === initialData.year ? initialData : undefined,
  });

  const figures = yearFigures(year, data?.months ?? [], currentMonth());
  // Opens on the latest month with spending; a pick that has since been emptied falls back too.
  const selected =
    figures.activeMonths.find((m) => m.month === pickedMonth) ?? figures.activeMonths.at(-1) ?? null;

  function changeYear(next: number) {
    setYear(next);
    setPickedMonth(null);
  }

  return (
    <>
      <YearHero
        year={year}
        currentYear={currentYear()}
        onYearChange={changeYear}
        currency={currency}
        data={data}
        figures={figures}
        selectedMonth={selected?.month ?? null}
        onSelectMonth={setPickedMonth}
      />
      <div className="mx-auto max-w-lg space-y-9 px-6 pb-8 pt-6">
        {isError && !data && <LoadError onRetry={() => refetch()} />}
        {data && selected && (
          <>
            <MonthDetail month={monthKey(year, selected.month)} row={selected} currency={currency} />
            <YearInsights data={data} figures={figures} currency={currency} />
            <YearCategories categories={data.categories} currency={currency} />
          </>
        )}
        {data && hasTransactions(data.transactions) && (
          <YearTransactions transactions={data.transactions} currency={currency} />
        )}
        {data && !selected && !hasTransactions(data.transactions) && <EmptyYear year={year} />}
        {data && selected && (
          <a
            href={`/api/expenses/export?year=${year}`}
            download
            className="flex h-12 items-center justify-center rounded-2xl border border-app-accent text-[15px] font-semibold text-app-accent"
          >
            Download all of {year} as CSV
          </a>
        )}
      </div>
    </>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-app-danger-soft p-6 text-center text-sm text-app-danger">
      <p>This year&apos;s report didn&apos;t load. Check your connection.</p>
      <button type="button" onClick={onRetry} className="mt-1 min-h-11 px-4 font-semibold underline underline-offset-4">
        Try again
      </button>
    </div>
  );
}

function EmptyYear({ year }: { year: number }) {
  return (
    <div className="rounded-2xl bg-app-field px-6 py-8 text-center">
      <p className="text-sm font-semibold text-app-ink">No expenses in {year}</p>
      <p className="mt-1 text-sm text-app-muted">Expenses you add will show up here.</p>
    </div>
  );
}
