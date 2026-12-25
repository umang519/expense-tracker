"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import AddExpenseSheet from "@/components/AddExpenseSheet";
import HeroHeader from "@/components/HeroHeader";
import MonthCurve from "./MonthCurve";
import { useMonthExpenses, useMonthSummary } from "./useMonthData";
import { formatAmount } from "@/lib/format";
import { buildMonthPace, describePace } from "@/lib/monthPace";
import { todayInIndia } from "@/lib/today";
import type { MonthlySummary } from "@/lib/data/summary";
import type { PopulatedExpense } from "@/lib/types";

interface Props {
  month: string;
  currency: string;
  initialSummary: MonthlySummary;
  initialExpenses: PopulatedExpense[];
  isNewUser?: boolean;
  /** Top row: month link and account on the dashboard, month switcher on the month page. */
  children: ReactNode;
}

export default function MonthHero({
  month,
  currency,
  initialSummary,
  initialExpenses,
  isNewUser = false,
  children,
}: Props) {
  // Both queries start from server data, so there is always something to show;
  // a failed background refetch keeps the last good numbers.
  const { data: summary = initialSummary } = useMonthSummary(month, initialSummary);
  const { data: expenses = initialExpenses } = useMonthExpenses(month, initialExpenses);

  const pace = buildMonthPace({
    month,
    today: todayInIndia(),
    expenses,
    budget: summary.overallBudget?.amount ?? null,
  });
  const sentence = describePace(pace, currency);
  const isOver = pace.remaining !== null && pace.remaining < 0;
  const showWelcome = isNewUser && pace.total === 0;

  return (
    <HeroHeader>
        {children}
        <p
          data-testid="month-total"
          className="mt-3 text-[2.75rem] font-semibold leading-[1.2] tracking-[-0.03em] tabular-nums"
        >
          {formatAmount(pace.total, currency)}
        </p>
        <p className={`mt-0.5 text-[15px] leading-snug ${isOver ? "text-app-hero-alert" : "text-app-hero-muted"}`}>
          {sentence}
        </p>

        {showWelcome ? (
          <FirstExpensePrompt />
        ) : (
          <div className="mt-5">
            <MonthCurve pace={pace} label={`Spending by day: ${formatAmount(pace.total, currency)} ${sentence}`} />
          </div>
        )}

        {!showWelcome && pace.budget === null && pace.todayDay !== null && (
          <Link
            href="/categories"
            className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-app-hero-line underline underline-offset-4"
          >
            Set a budget to see your pace
          </Link>
        )}
    </HeroHeader>
  );
}

function FirstExpensePrompt() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-2 mt-5 h-12 w-full rounded-2xl bg-app-hero-ink text-[15px] font-semibold text-app-hero"
      >
        Log your first expense
      </button>
      <AddExpenseSheet isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}
