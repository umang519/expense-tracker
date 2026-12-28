"use client";

import { useCallback, useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";
import { transactionTotals } from "@/lib/transactions";
import type { Transaction } from "@/lib/types";
import TransactionSheet from "./TransactionSheet";
import TransactionsHero from "./TransactionsHero";
import TransactionYears from "./TransactionYears";
import { useDeleteTransaction, useTransactions } from "./useTransactions";

export default function TransactionsView() {
  const currency = useCurrency();
  const { data: transactions, isError, refetch } = useTransactions();
  const remove = useDeleteTransaction();
  const [sheet, setSheet] = useState<"add" | Transaction | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  return (
    <main className="min-h-screen bg-app-canvas">
      <TransactionsHero
        totals={transactions?.length ? transactionTotals(transactions) : null}
        currency={currency}
        onAdd={() => setSheet("add")}
      />

      <div className="mx-auto max-w-lg px-6 pb-8 pt-6">
        {remove.isError && (
          <p role="alert" className="mb-4 rounded-2xl bg-app-danger-soft px-4 py-3 text-sm text-app-danger">
            That transaction wasn&apos;t deleted. Please try again.
          </p>
        )}
        {!transactions && !isError && <Loading />}
        {!transactions && isError && <LoadError onRetry={() => refetch()} />}
        {transactions?.length === 0 && <Empty />}
        {transactions && transactions.length > 0 && (
          <TransactionYears
            transactions={transactions}
            currency={currency}
            onEdit={setSheet}
            onDelete={(id) => remove.mutate(id)}
          />
        )}
      </div>

      {sheet && <TransactionSheet initial={sheet === "add" ? undefined : sheet} onClose={closeSheet} />}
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
      <p>Your transactions didn&apos;t load. Check your connection.</p>
      <button type="button" onClick={onRetry} className="mt-1 min-h-11 px-4 font-semibold underline underline-offset-4">
        Try again
      </button>
    </div>
  );
}

function Empty() {
  return (
    <div className="rounded-2xl bg-app-field px-6 py-8 text-center">
      <p className="text-sm font-semibold text-app-ink">No transactions yet</p>
      <p className="mt-1 text-sm text-app-muted">
        Tap Add at the top for things like a deposit, a bonus or a big purchase.
      </p>
    </div>
  );
}
