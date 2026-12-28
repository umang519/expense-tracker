"use client";

import { useCallback, useState } from "react";
import { useCategories } from "@/components/categories/useCategories";
import { useCurrency } from "@/components/CurrencyProvider";
import { parseYmd } from "@/lib/recurring";
import { monthOutlook, recurringRows } from "@/lib/recurringOverview";
import { todayInIndia } from "@/lib/today";
import type { RecurringEntry } from "@/lib/types";
import RecurringHero from "./RecurringHero";
import RecurringRows from "./RecurringRows";
import RecurringSheet from "./RecurringSheet";
import { useDeleteRecurring, useRecurring, useSetRecurringActive } from "./useRecurring";

export default function RecurringView() {
  const currency = useCurrency();
  const recurring = useRecurring();
  const categories = useCategories();
  const setActive = useSetRecurringActive();
  const remove = useDeleteRecurring();
  const [sheet, setSheet] = useState<"add" | RecurringEntry | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const today = todayInIndia();
  const entries = recurring.data;
  const loaded = entries !== undefined && categories.data !== undefined;
  const failed = !loaded && (recurring.isError || categories.isError);
  const changeError = setActive.error ?? remove.error;

  function retry() {
    recurring.refetch();
    categories.refetch();
  }

  return (
    <main className="min-h-screen bg-app-canvas">
      <RecurringHero
        outlook={loaded && entries.length > 0 ? monthOutlook(entries, today) : null}
        monthName={parseYmd(today).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" })}
        currency={currency}
        onAdd={() => setSheet("add")}
      />

      <div className="mx-auto max-w-lg px-6 pb-8 pt-6">
        {changeError && (
          <p role="alert" className="mb-4 rounded-2xl bg-app-danger-soft px-4 py-3 text-sm text-app-danger">
            {changeError.message}
          </p>
        )}
        {!loaded && !failed && <Loading />}
        {failed && <LoadError onRetry={retry} />}
        {loaded && entries.length === 0 && <Empty />}
        {loaded && entries.length > 0 && (
          <>
            <RecurringRows
              rows={recurringRows(entries, today)}
              currency={currency}
              onEdit={setSheet}
              onSetActive={(id, isActive) => setActive.mutate({ id, isActive })}
              onDelete={(id) => remove.mutate(id)}
            />
            <p className="mt-6 text-[13px] text-app-muted">
              Due expenses are logged the next time you open the app.
            </p>
          </>
        )}
      </div>

      {sheet && loaded && (
        <RecurringSheet
          entry={sheet === "add" ? undefined : sheet}
          categories={categories.data}
          onClose={closeSheet}
        />
      )}
    </main>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="space-y-2">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-14 animate-pulse rounded-xl bg-app-field motion-reduce:animate-none" />
      ))}
    </div>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-app-danger-soft p-6 text-center text-sm text-app-danger">
      <p>Your recurring expenses didn&apos;t load. Check your connection.</p>
      <button type="button" onClick={onRetry} className="mt-1 min-h-11 px-4 font-semibold underline underline-offset-4">
        Try again
      </button>
    </div>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl bg-app-field px-6 py-8 text-center">
      <p className="text-sm font-semibold text-app-ink">Nothing recurring yet</p>
      <p className="mt-1 text-sm text-app-muted">Tap Add at the top for rent, a SIP or a subscription.</p>
    </div>
  );
}
