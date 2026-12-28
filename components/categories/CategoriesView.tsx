"use client";

import { useCallback, useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";
import { limitsTotal, lookupBudgets } from "@/lib/budgets";
import type { Category } from "@/lib/types";
import CategoriesHero from "./CategoriesHero";
import { ActiveCategories, ArchivedCategories } from "./CategoryRows";
import CategorySheet from "./CategorySheet";
import OverallBudgetSheet from "./OverallBudgetSheet";
import { useBudgets, useCategories, useRemoveCategory, useRestoreCategory } from "./useCategories";

type Sheet = { kind: "budget" } | { kind: "category"; category?: Category };

export default function CategoriesView() {
  const currency = useCurrency();
  const categories = useCategories();
  const budgets = useBudgets();
  const remove = useRemoveCategory();
  const restore = useRestoreCategory();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const active = categories.data?.filter((c) => !c.isArchived) ?? [];
  const archived = categories.data?.filter((c) => c.isArchived) ?? [];
  const { overall, byCategory } = lookupBudgets(budgets.data ?? []);
  const loaded = categories.data !== undefined && budgets.data !== undefined;
  const failed = !loaded && (categories.isError || budgets.isError);
  const changeError = remove.error ?? restore.error;

  function retry() {
    categories.refetch();
    budgets.refetch();
  }

  return (
    <main className="min-h-screen bg-app-canvas">
      <CategoriesHero
        budget={loaded ? overall?.amount ?? null : undefined}
        limits={limitsTotal(active, byCategory)}
        currency={currency}
        onAdd={() => setSheet({ kind: "category" })}
        onEditBudget={() => setSheet({ kind: "budget" })}
      />

      <div className="mx-auto max-w-lg px-6 pb-8 pt-5">
        {changeError && (
          <p role="alert" className="mb-4 rounded-2xl bg-app-danger-soft px-4 py-3 text-sm text-app-danger">
            {changeError.message}
          </p>
        )}
        {!loaded && !failed && <Loading />}
        {failed && <LoadError onRetry={retry} />}
        {loaded && active.length === 0 && <Empty />}
        {loaded && active.length > 0 && (
          <ActiveCategories
            categories={active}
            limits={byCategory}
            currency={currency}
            onEdit={(category) => setSheet({ kind: "category", category })}
            onRemove={(id) => remove.mutate(id)}
          />
        )}
        {loaded && archived.length > 0 && (
          <ArchivedCategories
            categories={archived}
            onRestore={(id) => restore.mutate(id)}
            disabled={restore.isPending}
          />
        )}
      </div>

      {sheet?.kind === "budget" && <OverallBudgetSheet budget={overall ?? undefined} onClose={closeSheet} />}
      {sheet?.kind === "category" && (
        <CategorySheet
          category={sheet.category}
          budget={sheet.category && byCategory.get(sheet.category._id)}
          usedColors={active.map((c) => c.color)}
          onClose={closeSheet}
        />
      )}
    </main>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="space-y-2">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-12 animate-pulse rounded-xl bg-app-field motion-reduce:animate-none" />
      ))}
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-app-danger-soft p-6 text-center text-sm text-app-danger">
      <p>Your categories didn&apos;t load. Check your connection.</p>
      <button type="button" onClick={onRetry} className="mt-1 min-h-11 px-4 font-semibold underline underline-offset-4">
        Try again
      </button>
    </div>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl bg-app-field px-6 py-8 text-center">
      <p className="text-sm font-semibold text-app-ink">No categories yet</p>
      <p className="mt-1 text-sm text-app-muted">Tap Add at the top. Every expense needs one.</p>
    </div>
  );
}
