"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { loadJson, sendJson } from "@/lib/api-request";
import type { Budget, Category } from "@/lib/types";

function saveLimit(categoryId: string | null, limit: number | null, current: Budget | undefined) {
  if (limit === (current?.amount ?? null)) return Promise.resolve({});
  if (limit === null) return sendJson("DELETE", `/api/budgets/${current!._id}`);
  return sendJson("POST", "/api/budgets", { categoryId, amount: limit });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => loadJson<Category[]>("/api/categories", "categories") });
}

export function useBudgets() {
  return useQuery({ queryKey: ["budgets"], queryFn: () => loadJson<Budget[]>("/api/budgets", "budgets") });
}

// Expenses, recurring entries and summaries all carry the category's name,
// colour or budget, so they go stale along with it.
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of ["categories", "budgets", "summary", "expenses", "recurring"]) {
      qc.invalidateQueries({ queryKey: [key] });
    }
  };
}

export interface CategoryValues {
  name: string;
  color: string;
  /** Null for no monthly limit. */
  limit: number | null;
}

/** Creates a category, or updates the given one, along with its monthly limit. */
export function useSaveCategory(category: Category | undefined, budget: Budget | undefined, onSaved: () => void) {
  const refresh = useRefresh();
  // The limit is a second request. If only that one fails, trying again must
  // update the category just created instead of adding it twice.
  const savedId = useRef(category?._id);
  return useMutation({
    mutationFn: async ({ name, color, limit }: CategoryValues) => {
      if (savedId.current) {
        await sendJson("PATCH", `/api/categories/${savedId.current}`, { name, color });
      } else {
        const created = await sendJson<{ category: Category }>("POST", "/api/categories", { name, color });
        savedId.current = created.category._id;
      }
      await saveLimit(savedId.current, limit, budget);
    },
    onSuccess: onSaved,
    onSettled: refresh,
  });
}

export function useSaveOverallBudget(current: Budget | undefined, onSaved: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (limit: number | null) => saveLimit(null, limit, current),
    onSuccess: onSaved,
    onSettled: refresh,
  });
}

/** The server archives a category that has expenses and deletes one that has none. */
export function useRemoveCategory() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => sendJson("DELETE", `/api/categories/${id}`), onSettled: refresh });
}

export function useRestoreCategory() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => sendJson("PATCH", `/api/categories/${id}`, { isArchived: false }),
    onSettled: refresh,
  });
}
