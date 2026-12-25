"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { PopulatedExpense, Category } from "@/lib/types";
import { formatAmount } from "@/lib/format";
import { clientFetch } from "@/lib/client-fetch";
import { dequeue } from "@/lib/offlineQueue";
import { useMonthExpenses } from "./month/useMonthData";
import AddExpenseSheet from "./AddExpenseSheet";

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

async function fetchCategories(): Promise<Category[]> {
  const res = await clientFetch("/api/categories");
  if (!res.ok) throw new Error("Failed to load categories");
  return (await res.json()).categories;
}

// Row menu height at its tallest (the delete confirmation) plus the bottom bar.
// With less room than this below the ⋮ button, the menu opens upward instead
// of ending up behind the bar.
const MENU_CLEARANCE_PX = 200;

interface Props {
  month: string;
  currency?: string;
  initialExpenses?: PopulatedExpense[];
  initialCategories?: Category[];
}

export default function ExpenseList({ month, currency = "INR", initialExpenses, initialCategories }: Props) {
  const qc = useQueryClient();
  const { data: expenses = [], isLoading, isError } = useMonthExpenses(month, initialExpenses);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    staleTime: 60_000,
    initialData: initialCategories,
  });

  // Filters
  const [filterCategoryId, setFilterCategoryId] = useState("");
  const [filterNote, setFilterNote] = useState("");

  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuOpensUp, setMenuOpensUp] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editExpense, setEditExpense] = useState<PopulatedExpense | null>(null);
  const [undoExpense, setUndoExpense] = useState<PopulatedExpense | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    };
  }, []);

  function showDeleteError(msg: string) {
    setDeleteError(msg);
    setTimeout(() => setDeleteError(""), 4000);
  }

  function hideUndo() {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    undoTimerRef.current = null;
    setUndoExpense(null);
  }

  // Deletes hit the server immediately. The previous design deferred the
  // DELETE behind a 5s undo timer, which was silently dropped whenever the
  // component unmounted or the page reloaded inside that window — and when
  // the last expense was removed, the empty state hid the undo toast, so users
  // navigated away and the expense "came back". Undo now re-creates instead.
  const deleteMutation = useMutation({
    mutationFn: async (expense: PopulatedExpense) => {
      const res = await fetch(`/api/expenses/${expense._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onMutate: async (expense) => {
      await qc.cancelQueries({ queryKey: ["expenses", month] });
      const prev = qc.getQueryData<PopulatedExpense[]>(["expenses", month]);
      qc.setQueryData<PopulatedExpense[]>(["expenses", month], (old) =>
        (old ?? []).filter((e) => e._id !== expense._id)
      );
      return { prev };
    },
    onError: (_err, _expense, ctx) => {
      if (ctx?.prev) qc.setQueryData(["expenses", month], ctx.prev);
      hideUndo();
      showDeleteError("Could not delete. Please try again.");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["expenses", month] });
      qc.invalidateQueries({ queryKey: ["summary"] });
    },
  });

  const restoreMutation = useMutation({
    mutationFn: async (expense: PopulatedExpense) => {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: expense.date.substring(0, 10),
          categoryId: expense.categoryId._id,
          amount: expense.amount,
          note: expense.note || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to restore");
    },
    onError: () => showDeleteError("Could not undo. Please add the expense again."),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["expenses", month] });
      qc.invalidateQueries({ queryKey: ["summary"] });
    },
  });

  function handleDeleteConfirmed(expense: PopulatedExpense) {
    setActiveMenuId(null);
    setConfirmDeleteId(null);

    // Not on the server yet — an add still in flight, or queued while offline.
    if (expense._id.startsWith("optimistic-")) {
      showDeleteError("Still saving — try again in a moment.");
      return;
    }
    if (expense._id.startsWith("pending-")) {
      dequeue(expense._id.slice("pending-".length));
      qc.setQueryData<PopulatedExpense[]>(["expenses", month], (old) =>
        (old ?? []).filter((e) => e._id !== expense._id)
      );
      return;
    }

    deleteMutation.mutate(expense);

    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoExpense(expense);
    undoTimerRef.current = setTimeout(() => {
      setUndoExpense(null);
      undoTimerRef.current = null;
    }, 5000);
  }

  function handleUndo() {
    if (!undoExpense) return;
    restoreMutation.mutate(undoExpense);
    hideUndo();
  }

  // Client-side filtering
  const filtered = useMemo(() => {
    let result = expenses;
    if (filterCategoryId) {
      result = result.filter((e) => e.categoryId._id === filterCategoryId);
    }
    if (filterNote.trim()) {
      const q = filterNote.trim().toLowerCase();
      result = result.filter((e) => e.note?.toLowerCase().includes(q));
    }
    return result;
  }, [expenses, filterCategoryId, filterNote]);

  const hasFilters = filterCategoryId !== "" || filterNote.trim() !== "";

  // Build export URL from current filters
  function exportUrl() {
    const params = new URLSearchParams({ month });
    if (filterCategoryId) params.set("categoryId", filterCategoryId);
    if (filterNote.trim()) params.set("note", filterNote.trim());
    return `/api/expenses/export?${params.toString()}`;
  }

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-xl bg-app-field motion-reduce:animate-none" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-2xl bg-app-danger-soft p-6 text-center">
        <p className="text-sm text-app-danger">Could not load expenses. Try refreshing.</p>
      </div>
    );
  }

  const groups = filtered.reduce<Record<string, PopulatedExpense[]>>((acc, e) => {
    const key = e.date.substring(0, 10);
    (acc[key] ??= []).push(e);
    return acc;
  }, {});

  const sortedDays = Object.keys(groups).sort((a, b) => b.localeCompare(a));

  return (
    <>
      {activeMenuId && (
        <div
          className="fixed inset-0 z-[5]"
          onClick={() => {
            setActiveMenuId(null);
            setConfirmDeleteId(null);
          }}
        />
      )}

      {/* Empty month — rendered inline (not an early return) so the undo and
          error toasts below still show after deleting the last expense. */}
      {expenses.length === 0 && (
        <div className="rounded-2xl bg-app-field px-6 py-8 text-center">
          <p className="text-sm font-semibold text-app-ink">No expenses in this month</p>
          <p className="mt-1 text-sm text-app-muted">Tap + to add one. It shows up here, grouped by day.</p>
        </div>
      )}

      {/* Filter bar */}
      {expenses.length > 0 && (
      <div className="mb-4 flex items-center gap-2">
        <select
          value={filterCategoryId}
          onChange={(e) => setFilterCategoryId(e.target.value)}
          className="h-11 flex-1 min-w-0 rounded-xl bg-app-field px-3 text-sm text-app-ink focus:outline-none focus:ring-2 focus:ring-app-accent"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>

        <input
          type="search"
          placeholder="Search notes…"
          value={filterNote}
          onChange={(e) => setFilterNote(e.target.value)}
          className="h-11 flex-1 min-w-0 rounded-xl bg-app-field px-3 text-sm text-app-ink placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent"
          aria-label="Search notes"
        />

        <a
          href={exportUrl()}
          download
          title="Download CSV"
          aria-label="Download CSV"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-app-field text-app-muted transition-colors hover:text-app-accent"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </a>
      </div>
      )}

      {/* No-results state when filters are active */}
      {filtered.length === 0 && hasFilters && (
        <div className="rounded-2xl bg-app-field px-6 py-8 text-center">
          <p className="text-sm text-app-muted">No expenses match your filters.</p>
          <button
            onClick={() => { setFilterCategoryId(""); setFilterNote(""); }}
            className="mt-1 min-h-11 text-sm font-semibold text-app-accent"
          >
            Clear filters
          </button>
        </div>
      )}

      <div className="space-y-5 pb-6">
        {sortedDays.map((day) => {
          const dayExpenses = groups[day];
          const dayTotal = dayExpenses.reduce((s, e) => s + e.amount, 0);

          return (
            <div key={day}>
              <div className="flex items-center justify-between text-[13px] text-app-muted">
                <h2 className="font-semibold">{formatDate(day)}</h2>
                <span className="tabular-nums">{formatAmount(dayTotal, currency)}</span>
              </div>

              <ul>
                {dayExpenses.map((expense) => (
                  <li
                    key={expense._id}
                    className="flex min-h-14 items-center gap-3 py-1.5"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: expense.categoryId.color }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold text-app-ink">
                        {expense.note || expense.categoryId.name}
                      </p>
                      {expense.note && (
                        <p className="truncate text-[13px] text-app-muted">{expense.categoryId.name}</p>
                      )}
                    </div>
                    <span className="shrink-0 text-[15px] font-semibold tabular-nums text-app-ink">
                      {formatAmount(expense.amount, currency)}
                    </span>

                    <div className="relative flex-shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (activeMenuId === expense._id) {
                            setActiveMenuId(null);
                            setConfirmDeleteId(null);
                          } else {
                            const { bottom } = e.currentTarget.getBoundingClientRect();
                            setMenuOpensUp(window.innerHeight - bottom < MENU_CLEARANCE_PX);
                            setActiveMenuId(expense._id);
                            setConfirmDeleteId(null);
                          }
                        }}
                        className="-mr-4 flex h-11 w-9 items-center justify-center rounded-lg text-lg leading-none text-app-muted"
                        aria-label="More options"
                        title="More options"
                      >
                        ⋮
                      </button>

                      {activeMenuId === expense._id && (
                        <div
                          className={`absolute right-0 ${menuOpensUp ? "bottom-10" : "top-10"} rounded-2xl border border-app-line bg-app-surface shadow-lg z-10 min-w-[184px] py-1`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {confirmDeleteId === expense._id ? (
                            <div className="px-3 py-2.5">
                              <p className="mb-2.5 text-sm font-medium text-app-ink">
                                Delete this expense?
                              </p>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleDeleteConfirmed(expense)}
                                  className="h-10 flex-1 rounded-xl bg-app-danger-fill text-sm font-semibold text-white"
                                >
                                  Delete
                                </button>
                                <button
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    setActiveMenuId(null);
                                  }}
                                  className="h-10 flex-1 rounded-xl border border-app-line text-sm text-app-ink"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <button
                                onClick={() => {
                                  setEditExpense(expense);
                                  setActiveMenuId(null);
                                }}
                                className="w-full text-left px-4 py-2.5 text-sm text-app-ink hover:bg-app-field flex items-center gap-2.5"
                              >
                                <span className="text-base leading-none">✎</span>
                                Edit
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(expense._id)}
                                className="w-full text-left px-4 py-2.5 text-sm text-app-danger hover:bg-app-danger-soft flex items-center gap-2.5"
                              >
                                <span className="text-base leading-none">✕</span>
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <AddExpenseSheet
        isOpen={!!editExpense}
        onClose={() => setEditExpense(null)}
        initialExpense={editExpense ?? undefined}
      />

      {undoExpense && (
        <div className="fixed bottom-24 left-4 right-4 z-50 flex items-center gap-3 bg-app-hero text-app-hero-ink text-sm px-4 py-3 rounded-xl shadow-lg max-w-lg mx-auto">
          <span className="flex-1">Expense deleted</span>
          <button
            onClick={handleUndo}
            disabled={deleteMutation.isPending}
            className="text-app-hero-line font-semibold py-0.5 px-2 rounded disabled:opacity-50"
          >
            Undo
          </button>
        </div>
      )}

      {deleteError && (
        <div className="fixed bottom-24 left-4 right-4 z-50 flex items-center gap-3 bg-app-danger-fill text-white text-sm px-4 py-3 rounded-xl shadow-lg max-w-lg mx-auto">
          <span className="flex-1">{deleteError}</span>
          <button onClick={() => setDeleteError("")} className="font-semibold hover:opacity-80 py-0.5 px-2 rounded">✕</button>
        </div>
      )}
    </>
  );
}
