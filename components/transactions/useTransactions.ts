"use client";

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { clientFetch } from "@/lib/client-fetch";
import type { Transaction } from "@/lib/types";
import type { TransactionCreateInput } from "@/lib/validation";

const KEY = ["transactions"];

async function fetchTransactions(): Promise<Transaction[]> {
  const res = await clientFetch("/api/transactions");
  if (!res.ok) throw new Error("Failed to load transactions");
  return (await res.json()).transactions;
}

// Reports shows these totals too, so its cached years are out of date as well.
function refresh(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: KEY });
  qc.invalidateQueries({ queryKey: ["summary"] });
}

export function useTransactions() {
  return useQuery({ queryKey: KEY, queryFn: fetchTransactions });
}

/** Creates a transaction, or updates the one with the given id. */
export function useSaveTransaction(id: string | undefined, onSaved: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: TransactionCreateInput) => {
      const res = await fetch(id ? `/api/transactions/${id}` : "/api/transactions", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }).catch(() => {
        throw new Error("You seem to be offline. Check your connection and try again.");
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? "This transaction wasn't saved. Please try again.");
      }
    },
    onSuccess: () => {
      refresh(qc);
      onSaved();
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/transactions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete transaction");
    },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: KEY });
      const previous = qc.getQueryData<Transaction[]>(KEY);
      qc.setQueryData<Transaction[]>(KEY, (old) => (old ?? []).filter((t) => t._id !== id));
      return { previous };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous) qc.setQueryData(KEY, ctx.previous);
    },
    onSettled: () => refresh(qc),
  });
}
