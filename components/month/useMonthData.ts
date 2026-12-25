"use client";

import { useQuery } from "@tanstack/react-query";
import { clientFetch } from "@/lib/client-fetch";
import type { MonthlySummary } from "@/lib/data/summary";
import type { PopulatedExpense } from "@/lib/types";

async function fetchSummary(month: string): Promise<MonthlySummary> {
  const res = await clientFetch(`/api/summary/monthly?month=${month}`);
  if (!res.ok) throw new Error("Failed to load summary");
  return res.json();
}

async function fetchExpenses(month: string): Promise<PopulatedExpense[]> {
  const res = await clientFetch(`/api/expenses?month=${month}`);
  if (!res.ok) throw new Error("Failed to load expenses");
  return (await res.json()).expenses;
}

export function useMonthSummary(month: string, initialData?: MonthlySummary) {
  return useQuery({
    queryKey: ["summary", "monthly", month],
    queryFn: () => fetchSummary(month),
    staleTime: 30_000,
    initialData,
  });
}

// The curve and the expense list read the same cache entry, so an optimistic
// add or delete moves both at once.
export function useMonthExpenses(month: string, initialData?: PopulatedExpense[]) {
  return useQuery({
    queryKey: ["expenses", month],
    queryFn: () => fetchExpenses(month),
    initialData,
  });
}
