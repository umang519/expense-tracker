"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { announceLogged } from "@/components/RecurringLoggedBanner";
import { loadJson, sendJson } from "@/lib/api-request";
import type { RecurringFrequency } from "@/lib/recurring";
import type { RecurringEntry } from "@/lib/types";

const KEY = ["recurring"];

export function useRecurring() {
  return useQuery({ queryKey: KEY, queryFn: () => loadJson<RecurringEntry[]>("/api/recurring", "recurring") });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: KEY });
}

// Due expenses are logged once per session (RecurringAutoGenerate). A new or
// changed entry may have some due already, so let the next page load check again.
function allowLoggingAgain() {
  sessionStorage.removeItem("recurring_generated");
}

export interface RecurringValues {
  categoryId: string;
  amount: number;
  note: string;
  frequency: RecurringFrequency;
  startDate: string;
  endDate: string | null;
}

/** Creates a recurring expense, or updates the given one. */
export function useSaveRecurring(entry: RecurringEntry | undefined, onSaved: () => void) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ categoryId, ...values }: RecurringValues) => {
      if (!entry) return sendJson("POST", "/api/recurring", { categoryId, ...values });
      // The server refuses archived categories, so an unchanged one is left out:
      // the rest of an entry stays editable after its category is archived.
      const changed = categoryId !== entry.categoryId?._id;
      return sendJson("PATCH", `/api/recurring/${entry._id}`, changed ? { categoryId, ...values } : values);
    },
    onSuccess: () => {
      allowLoggingAgain();
      onSaved();
    },
    onSettled: refresh,
  });
}

export function useSetRecurringActive() {
  const qc = useQueryClient();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      sendJson<{ generated: number }>("PATCH", `/api/recurring/${id}`, { isActive }),
    onSuccess: ({ generated }) => {
      allowLoggingAgain();
      // Pausing first logs anything that was already due.
      if (generated === 0) return;
      announceLogged(generated);
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
    },
    onSettled: refresh,
  });
}

export function useDeleteRecurring() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => sendJson("DELETE", `/api/recurring/${id}`), onSettled: refresh });
}
