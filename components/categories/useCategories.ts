"use client";

import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { clientFetch } from "@/lib/client-fetch";
import type { Budget, Category } from "@/lib/types";

async function load<T>(url: string, key: string): Promise<T> {
  const res = await clientFetch(url);
  if (!res.ok) throw new Error(`Failed to load ${key}`);
  return (await res.json())[key];
}

/** Sends a change and returns the response body; failures carry a message fit to show. */
async function send<T>(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new Error("You seem to be offline. Check your connection and try again.");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "That change wasn't saved. Please try again.");
  return data;
}

function saveLimit(categoryId: string | null, limit: number | null, current: Budget | undefined) {
  if (limit === (current?.amount ?? null)) return Promise.resolve({});
  if (limit === null) return send("DELETE", `/api/budgets/${current!._id}`);
  return send("POST", "/api/budgets", { categoryId, amount: limit });
}

export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: () => load<Category[]>("/api/categories", "categories") });
}

export function useBudgets() {
  return useQuery({ queryKey: ["budgets"], queryFn: () => load<Budget[]>("/api/budgets", "budgets") });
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
        await send("PATCH", `/api/categories/${savedId.current}`, { name, color });
      } else {
        const created = await send<{ category: Category }>("POST", "/api/categories", { name, color });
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
  return useMutation({ mutationFn: (id: string) => send("DELETE", `/api/categories/${id}`), onSettled: refresh });
}

export function useRestoreCategory() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => send("PATCH", `/api/categories/${id}`, { isArchived: false }),
    onSettled: refresh,
  });
}
