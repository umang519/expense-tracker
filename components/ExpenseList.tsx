"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { PopulatedExpense, Category } from "@/lib/types";
import { categoryWithChildrenIds } from "@/lib/categoryTree";
import CategoryOptions from "./CategoryOptions";
import { formatAmount } from "@/lib/format";
import { clientFetch } from "@/lib/client-fetch";
import { dequeue } from "@/lib/offlineQueue";
import AddExpenseSheet from "./AddExpenseSheet";

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

async function fetchExpenses(month: string): Promise<PopulatedExpense[]> {
  const res = await clientFetch(`/api/expenses?month=${month}`);
  if (!res.ok) throw new Error("Failed to load expenses");
  return (await res.json()).expenses;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await clientFetch("/api/categories");
  if (!res.ok) throw new Error("Failed to load categories");
  return (await res.json()).categories;
}

interface Props {
  month: string;
  currency?: string;
  initialExpenses?: PopulatedExpense[];
  initialCategories?: Category[];
}

export default function ExpenseList({ month, currency = "INR", initialExpenses, initialCategories }: Props) {
  const qc = useQueryClient();
  const { data: expenses = [], isLoading, isError } = useQuery({
    queryKey: ["expenses", month],
    queryFn: () => fetchExpenses(month),
    initialData: initialExpenses,
  });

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
      // A group also matches its subcategories' expenses.
      const ids = categoryWithChildrenIds(categories, filterCategoryId);
      result = result.filter((e) => ids.has(e.categoryId._id));
    }
    if (filterNote.trim()) {
      const q = filterNote.trim().toLowerCase();
      result = result.filter((e) => e.note?.toLowerCase().includes(q));
    }
    return result;
  }, [expenses, categories, filterCategoryId, filterNote]);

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
      <div className="space-y-2 mt-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-red-100 dark:border-red-900/50 p-6 text-center mt-2">
        <p className="text-sm text-red-500 dark:text-red-400">Could not load expenses. Try refreshing.</p>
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
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-8 text-center mt-2">
          <p className="text-gray-400 dark:text-gray-500 text-sm">No expenses this month yet.</p>
          <p className="text-gray-300 dark:text-gray-600 text-xs mt-1">Tap + to add your first expense.</p>
        </div>
      )}

      {/* Filter bar */}
      {expenses.length > 0 && (
      <div className="flex items-center gap-2 mt-2 mb-1">
        <select
          value={filterCategoryId}
          onChange={(e) => setFilterCategoryId(e.target.value)}
          className="flex-1 min-w-0 text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 focus:outline-none focus:ring-1 focus:ring-violet-400"
        >
          <option value="">All categories</option>
          <CategoryOptions categories={categories} />
        </select>

        <input
          type="search"
          placeholder="Search notes…"
          value={filterNote}
          onChange={(e) => setFilterNote(e.target.value)}
          className="flex-1 min-w-0 text-xs border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1.5 bg-white dark:bg-gray-900 placeholder-gray-300 dark:placeholder-gray-600 text-gray-600 dark:text-gray-400 focus:outline-none focus:ring-1 focus:ring-violet-400"
        />

        <a
          href={exportUrl()}
          download
          title="Download CSV"
          className="flex-shrink-0 flex items-center justify-center w-8 h-[30px] border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-400 dark:text-gray-500 hover:text-violet-600 dark:hover:text-violet-400 hover:border-violet-300 dark:hover:border-violet-700 transition-colors"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </a>
      </div>
      )}

      {/* No-results state when filters are active */}
      {filtered.length === 0 && hasFilters && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-8 text-center mt-2">
          <p className="text-gray-400 dark:text-gray-500 text-sm">No expenses match your filters.</p>
          <button
            onClick={() => { setFilterCategoryId(""); setFilterNote(""); }}
            className="mt-2 text-xs text-violet-500 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300"
          >
            Clear filters
          </button>
        </div>
      )}

      <div className="space-y-4 mt-2">
        {sortedDays.map((day) => {
          const dayExpenses = groups[day];
          const dayTotal = dayExpenses.reduce((s, e) => s + e.amount, 0);

          return (
            <div key={day}>
              <div className="flex items-center justify-between px-1 mb-1">
                <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wide">
                  {formatDate(day)}
                </span>
                <span className="text-xs text-gray-400 dark:text-gray-500">
                  {formatAmount(dayTotal, currency)}
                </span>
              </div>

              <ul className="space-y-1">
                {dayExpenses.map((expense) => (
                  <li
                    key={expense._id}
                    className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 flex items-center gap-3 px-4 py-3"
                  >
                    <span
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: expense.categoryId.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                          {expense.categoryId.name}
                        </span>
                        {expense.note && (
                          <span className="text-xs text-gray-400 dark:text-gray-500 truncate">
                            {expense.note}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-gray-800 dark:text-gray-100 flex-shrink-0">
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
                            setActiveMenuId(expense._id);
                            setConfirmDeleteId(null);
                          }
                        }}
                        className="text-gray-300 dark:text-gray-600 hover:text-gray-500 dark:hover:text-gray-400 w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 text-lg leading-none"
                        aria-label="More options"
                        title="More options"
                      >
                        ⋮
                      </button>

                      {activeMenuId === expense._id && (
                        <div
                          className="absolute right-0 top-8 bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 shadow-lg z-10 min-w-[160px] py-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {confirmDeleteId === expense._id ? (
                            <div className="px-3 py-2.5">
                              <p className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2.5">
                                Delete this expense?
                              </p>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleDeleteConfirmed(expense)}
                                  className="flex-1 py-1.5 bg-red-500 text-white text-xs rounded-lg font-medium hover:bg-red-600"
                                >
                                  Delete
                                </button>
                                <button
                                  onClick={() => {
                                    setConfirmDeleteId(null);
                                    setActiveMenuId(null);
                                  }}
                                  className="flex-1 py-1.5 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 text-xs rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800"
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
                                className="w-full text-left px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-2.5"
                              >
                                <span className="text-base leading-none">✎</span>
                                Edit
                              </button>
                              <button
                                onClick={() => setConfirmDeleteId(expense._id)}
                                className="w-full text-left px-4 py-2.5 text-sm text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2.5"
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
        <div className="fixed bottom-20 left-4 right-4 z-50 flex items-center gap-3 bg-gray-800 text-white text-sm px-4 py-3 rounded-xl shadow-lg max-w-lg mx-auto">
          <span className="flex-1">Expense deleted</span>
          <button
            onClick={handleUndo}
            disabled={deleteMutation.isPending}
            className="text-violet-300 font-semibold hover:text-violet-200 py-0.5 px-2 rounded disabled:opacity-50"
          >
            Undo
          </button>
        </div>
      )}

      {deleteError && (
        <div className="fixed bottom-20 left-4 right-4 z-50 flex items-center gap-3 bg-red-600 text-white text-sm px-4 py-3 rounded-xl shadow-lg max-w-lg mx-auto">
          <span className="flex-1">{deleteError}</span>
          <button onClick={() => setDeleteError("")} className="font-semibold hover:opacity-80 py-0.5 px-2 rounded">✕</button>
        </div>
      )}
    </>
  );
}
