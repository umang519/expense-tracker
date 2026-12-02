"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientFetch } from "@/lib/client-fetch";
import { currencySymbol, formatAmount } from "@/lib/format";
import { useCurrency } from "@/components/CurrencyProvider";
import {
  buildCategoryTree,
  filterTree,
  sortTreeAlphabetically,
  sortTreeByUsage,
  totalUsage,
  USAGE_SORT_MIN_EXPENSES,
} from "@/lib/categoryTree";

// Search and sort only earn their space once the list is long.
const TOOLS_MIN_CATEGORIES = 10;
import type { Category } from "@/lib/types";
import SearchInput from "@/components/SearchInput";

interface Budget {
  _id: string;
  categoryId: string | null;
  amount: number;
}

const PRESET_COLORS = [
  "#F97316", "#EF4444", "#EC4899", "#A855F7",
  "#6366F1", "#3B82F6", "#06B6D4", "#10B981",
  "#84CC16", "#EAB308", "#F59E0B", "#78716C",
];

async function fetchCategories(): Promise<Category[]> {
  const res = await clientFetch("/api/categories");
  if (!res.ok) throw new Error("Failed to load categories");
  const data = await res.json();
  return data.categories;
}

async function fetchBudgets(): Promise<Budget[]> {
  const res = await clientFetch("/api/budgets");
  if (!res.ok) throw new Error("Failed to load budgets");
  const data = await res.json();
  return data.budgets;
}

export default function CategoriesPage() {
  const qc = useQueryClient();
  const currency = useCurrency();
  const { data: categories = [], isLoading, isError } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });
  const { data: budgets = [] } = useQuery({
    queryKey: ["budgets"],
    queryFn: fetchBudgets,
  });

  const [showAddForm, setShowAddForm] = useState(false);
  // Name pre-filled when adding straight from a search with no match.
  const [addPrefill, setAddPrefill] = useState("");
  const [query, setQuery] = useState("");
  const [sortMode, setSortMode] = useState<"default" | "az">("default");
  // Group whose "add subcategory" form is open.
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [archiveConfirmId, setArchiveConfirmId] = useState<string | null>(null);
  const [editingBudgetId, setEditingBudgetId] = useState<string | null>(""); // categoryId or "overall"
  const [mutationError, setMutationError] = useState("");

  // Archived groups take their subcategories out of the active list with them
  // (the subcategories' own flags are untouched, so a restore brings them back).
  const activeCategories = categories.filter((c) => !c.isArchived);
  const baseTree = buildCategoryTree(activeCategories).filter(
    ({ group }) => !(group.parentId && categories.some((c) => c._id === group.parentId))
  );
  // "Default" = most used first once there's enough history, else the
  // catalog's own order (core categories first).
  const usageSorted = totalUsage(activeCategories) >= USAGE_SORT_MIN_EXPENSES;
  const orderedTree =
    sortMode === "az" ? sortTreeAlphabetically(baseTree) : usageSorted ? sortTreeByUsage(baseTree) : baseTree;
  const q = query.trim();
  const activeTree = filterTree(orderedTree, q);
  const showTools = activeCategories.length > TOOLS_MIN_CATEGORIES;
  const archived = categories.filter((c) => c.isArchived);
  const nameById = new Map(categories.map((c) => [c._id, c.name]));

  // Build lookup: categoryId → budget
  const budgetMap = new Map<string, Budget>();
  let overallBudget: Budget | null = null;
  for (const b of budgets) {
    if (b.categoryId === null || b.categoryId == null) {
      overallBudget = b;
    } else {
      budgetMap.set(b.categoryId, b);
    }
  }

  function toggleExpanded(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // ── Category mutations ─────────────────────────────────────────────────────

  const addMutation = useMutation({
    mutationFn: async (data: { name: string; color: string; parentId?: string }) => {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to create");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      setShowAddForm(false);
      setAddingSubFor(null);
      setAddPrefill("");
    },
  });

  const editMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; color?: string } }) => {
      const res = await fetch(`/api/categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error ?? "Failed to update");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      // These embed the category's name/color, so a rename/recolor makes them stale too.
      qc.invalidateQueries({ queryKey: ["summary"] });
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["recurring"] });
      setEditingId(null);
      setArchiveConfirmId(null);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async ({ id, archive }: { id: string; archive: boolean }) => {
      const res = await fetch(`/api/categories/${id}`, {
        method: archive ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: archive ? undefined : JSON.stringify({ isArchived: false }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed");
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
    onError: (err) => setMutationError(err.message || "Network error. Please try again."),
  });

  // ── Budget mutations ───────────────────────────────────────────────────────

  const upsertBudget = useMutation({
    mutationFn: async ({ categoryId, amount }: { categoryId: string | null; amount: number }) => {
      const res = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoryId, amount }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to save budget");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      setEditingBudgetId("");
    },
    onError: (err) => setMutationError(err.message || "Network error. Please try again."),
  });

  const deleteBudget = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/budgets/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to remove budget");
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["budgets"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      setEditingBudgetId("");
    },
    onError: (err) => setMutationError(err.message || "Network error. Please try again."),
  });

  if (isLoading) {
    return (
      <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4">
        <div className="max-w-lg mx-auto space-y-2 pt-20">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-gray-100 dark:bg-gray-800 rounded-xl animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  if (isError) {
    return (
      <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4">
        <div className="max-w-lg mx-auto pt-20">
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-red-100 dark:border-red-900/50 p-8 text-center">
            <p className="text-sm text-red-500 dark:text-red-400">Could not load categories. Try refreshing.</p>
          </div>
        </div>
      </main>
    );
  }

  // One category line (group or subcategory) with its inline editors.
  function renderRow(cat: Category, opts: { childCount?: number; isSub?: boolean } = {}) {
    const { childCount = 0, isSub = false } = opts;
    const isGroup = !isSub;
    // While searching, matching groups open up so the hits are visible.
    const expanded = expandedIds.has(cat._id) || (!!q && childCount > 0);

    if (editingId === cat._id) {
      return (
        <CategoryForm
          initial={{ name: cat.name, color: cat.color }}
          onSave={(data) => editMutation.mutate({ id: cat._id, data })}
          onCancel={() => setEditingId(null)}
          saving={editMutation.isPending}
          error={editMutation.error?.message}
        />
      );
    }

    return (
      <>
        <div className={`flex items-center gap-3 ${isSub ? "px-4 py-2.5" : "px-4 py-3"}`}>
          {cat.icon ? (
            <span className="w-4 text-base leading-none flex-shrink-0 flex justify-center" aria-hidden="true">{cat.icon}</span>
          ) : (
            <span
              className={`${isSub ? "w-3 h-3" : "w-4 h-4"} rounded-full flex-shrink-0`}
              style={{ backgroundColor: cat.color }}
            />
          )}
          {isGroup ? (
            <button
              type="button"
              onClick={() => toggleExpanded(cat._id)}
              aria-expanded={expanded}
              className="flex-1 min-w-0 text-left text-sm font-medium text-gray-800 dark:text-gray-100"
            >
              <span className="truncate">{cat.name}</span>
              <span className="ml-1.5 text-xs font-normal text-gray-400 dark:text-gray-500">
                {childCount > 0 ? `${childCount} sub ` : ""}{expanded ? "▾" : "▸"}
              </span>
            </button>
          ) : (
            <span className="flex-1 min-w-0 truncate text-sm text-gray-700 dark:text-gray-200">
              {cat.name}
            </span>
          )}

          {archiveConfirmId === cat._id ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {childCount > 0 ? "Archive with subs?" : "Archive?"}
              </span>
              <button
                onClick={() => {
                  archiveMutation.mutate({ id: cat._id, archive: true });
                  setArchiveConfirmId(null);
                }}
                className="text-xs text-red-500 dark:text-red-400 font-medium px-2 py-1 rounded border border-red-200 dark:border-red-800/60 hover:bg-red-50 dark:hover:bg-red-500/10"
              >
                Confirm
              </button>
              <button
                onClick={() => setArchiveConfirmId(null)}
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 px-2 py-1 rounded"
              >
                Cancel
              </button>
            </div>
          ) : (
            <>
              {/* Budget chip */}
              {budgetMap.has(cat._id) ? (
                <button
                  onClick={() => setEditingBudgetId(
                    editingBudgetId === cat._id ? "" : cat._id
                  )}
                  className="text-xs px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 font-medium hover:bg-violet-100 dark:hover:bg-violet-500/20 transition-colors"
                >
                  {formatAmount(budgetMap.get(cat._id)!.amount, currency)}
                </button>
              ) : (
                <button
                  onClick={() => setEditingBudgetId(
                    editingBudgetId === cat._id ? "" : cat._id
                  )}
                  className="text-xs text-gray-300 dark:text-gray-600 hover:text-violet-500 dark:hover:text-violet-400 transition-colors px-1"
                  title="Set budget"
                >
                  + budget
                </button>
              )}
              <button
                onClick={() => {
                  setEditingId(cat._id);
                  setShowAddForm(false);
                  setAddingSubFor(null);
                  setArchiveConfirmId(null);
                  setEditingBudgetId("");
                }}
                className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded"
                aria-label="Edit category"
              >
                ✎
              </button>
              <button
                onClick={() => setArchiveConfirmId(cat._id)}
                disabled={archiveMutation.isPending}
                className="text-gray-400 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400 p-1 rounded disabled:opacity-50"
                aria-label="Archive category"
              >
                ⊖
              </button>
            </>
          )}
        </div>

        {/* Inline budget editor */}
        {editingBudgetId === cat._id && (
          <BudgetInlineForm
            current={budgetMap.get(cat._id) ?? null}
            note={childCount > 0 ? "Includes all its subcategories." : undefined}
            onSave={(amount) =>
              upsertBudget.mutate({ categoryId: cat._id, amount })
            }
            onRemove={
              budgetMap.has(cat._id)
                ? () => deleteBudget.mutate(budgetMap.get(cat._id)!._id)
                : undefined
            }
            onCancel={() => setEditingBudgetId("")}
            saving={upsertBudget.isPending || deleteBudget.isPending}
          />
        )}
      </>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between py-4 mb-4">
          <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">Categories</h1>
          {!showAddForm && (
            <button
              onClick={() => { setAddPrefill(""); setShowAddForm(true); setEditingId(null); setAddingSubFor(null); }}
              className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <span className="text-base leading-none">+</span> Add
            </button>
          )}
        </div>

        {mutationError && (
          <div className="mb-3 flex items-center justify-between gap-3 bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-900/50 rounded-xl px-4 py-2.5">
            <p className="text-sm text-red-600 dark:text-red-400">{mutationError}</p>
            <button onClick={() => setMutationError("")} className="text-red-400 hover:text-red-600 dark:hover:text-red-400 text-lg leading-none flex-shrink-0">✕</button>
          </div>
        )}

        {/* Add form */}
        {showAddForm && (
          <CategoryForm
            key={addPrefill}
            initial={addPrefill ? { name: addPrefill, color: PRESET_COLORS[0] } : undefined}
            submitLabel="Add"
            onSave={(data) => addMutation.mutate(data)}
            onCancel={() => { setShowAddForm(false); setAddPrefill(""); }}
            saving={addMutation.isPending}
            error={addMutation.error?.message}
          />
        )}

        {/* Search + sort — only once the list is long */}
        {showTools && (
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 min-w-0">
              <SearchInput value={query} onChange={setQuery} placeholder="Search categories…" label="Search categories" />
            </div>
            <div className="flex flex-shrink-0 rounded-xl border border-gray-200 dark:border-gray-700 p-0.5 bg-white dark:bg-gray-900" role="group" aria-label="Sort categories">
              {([
                ["default", usageSorted ? "Most used" : "Default"],
                ["az", "A–Z"],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  aria-pressed={sortMode === mode}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    sortMode === mode
                      ? "bg-violet-600 text-white"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Search with no match — offer to add it rather than leave the user stuck */}
        {q && activeTree.length === 0 && !showAddForm && (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-6 text-center">
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">No category matches “{q}”.</p>
            <button
              type="button"
              onClick={() => {
                addMutation.reset();
                setAddPrefill(q[0].toUpperCase() + q.slice(1));
                setShowAddForm(true);
                setEditingId(null);
                setAddingSubFor(null);
              }}
              className="text-sm font-medium text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300"
            >
              + Add “{q}” as a new category
            </button>
          </div>
        )}

        {/* Active categories — groups, each expandable to its subcategories */}
        {q && activeTree.length === 0 ? null : activeTree.length === 0 && !showAddForm ? (
          <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-8 text-center text-gray-400 dark:text-gray-500 text-sm">
            No categories yet. Add one above.
          </div>
        ) : (
          <ul className="space-y-2">
            {activeTree.map(({ group, children }) =>
              editingId === group._id ? (
                <li key={group._id}>{renderRow(group)}</li>
              ) : (
                <li key={group._id} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800">
                  {renderRow(group, { childCount: children.length })}

                  {(expandedIds.has(group._id) || (!!q && children.length > 0)) && (
                    <div className="border-t border-gray-100 dark:border-gray-800 pl-5">
                      <ul className="divide-y divide-gray-50 dark:divide-gray-800/60">
                        {children.map((child) => (
                          <li key={child._id} className={editingId === child._id ? "py-2 pr-3" : ""}>
                            {renderRow(child, { isSub: true })}
                          </li>
                        ))}
                      </ul>
                      <div className="pr-3 py-2">
                        {addingSubFor === group._id ? (
                          <CategoryForm
                            initial={{ name: "", color: group.color }}
                            submitLabel="Add"
                            placeholder="e.g. Food Delivery"
                            onSave={(data) => addMutation.mutate({ ...data, parentId: group._id })}
                            onCancel={() => setAddingSubFor(null)}
                            saving={addMutation.isPending}
                            error={addMutation.error?.message}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              addMutation.reset();
                              setAddingSubFor(group._id);
                              setShowAddForm(false);
                              setEditingId(null);
                            }}
                            className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 px-1 py-1"
                          >
                            + Add subcategory
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </li>
              )
            )}
          </ul>
        )}

        {/* ── Monthly Budgets summary ──────────────────────────────────────── */}
        <div className="mt-8">
          <div className="flex items-center justify-between mb-2 px-1">
            <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
              Monthly Budgets
            </h2>
          </div>

          {/* Overall budget */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 mb-2">
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="w-4 h-4 rounded-full bg-violet-200 dark:bg-violet-500/30 flex-shrink-0" />
              <span className="flex-1 text-sm font-medium text-gray-700 dark:text-gray-300">Overall (all categories)</span>
              {overallBudget ? (
                <button
                  onClick={() => setEditingBudgetId(
                    editingBudgetId === "overall" ? "" : "overall"
                  )}
                  className="text-xs px-2 py-0.5 rounded-full bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400 font-medium hover:bg-violet-100 dark:hover:bg-violet-500/20 transition-colors"
                >
                  {formatAmount(overallBudget.amount, currency)}
                </button>
              ) : (
                <button
                  onClick={() => setEditingBudgetId(
                    editingBudgetId === "overall" ? "" : "overall"
                  )}
                  className="text-xs text-gray-300 dark:text-gray-600 hover:text-violet-500 dark:hover:text-violet-400 transition-colors px-1"
                >
                  + budget
                </button>
              )}
            </div>
            {editingBudgetId === "overall" && (
              <BudgetInlineForm
                current={overallBudget}
                onSave={(amount) => upsertBudget.mutate({ categoryId: null, amount })}
                onRemove={
                  overallBudget
                    ? () => deleteBudget.mutate(overallBudget!._id)
                    : undefined
                }
                onCancel={() => setEditingBudgetId("")}
                saving={upsertBudget.isPending || deleteBudget.isPending}
              />
            )}
          </div>

          <p className="text-xs text-gray-400 dark:text-gray-500 px-1">
            Budgets repeat every month. Set per-category limits above on each category row.
          </p>
        </div>

        {/* Archived section */}
        {archived.length > 0 && (
          <div className="mt-8">
            <h2 className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2 px-1">
              Archived ({archived.length})
            </h2>
            <ul className="space-y-2">
              {archived.map((cat) => (
                <li
                  key={cat._id}
                  className="bg-white dark:bg-gray-900 rounded-xl border border-gray-100 dark:border-gray-800 flex items-center gap-3 px-4 py-3 opacity-60"
                >
                  <span
                    className="w-4 h-4 rounded-full flex-shrink-0"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="flex-1 text-sm text-gray-500 dark:text-gray-400 line-through">
                    {cat.parentId && nameById.has(cat.parentId) ? `${nameById.get(cat.parentId)} › ` : ""}
                    {cat.name}
                  </span>
                  <button
                    onClick={() => archiveMutation.mutate({ id: cat._id, archive: false })}
                    disabled={archiveMutation.isPending}
                    className="text-xs text-violet-600 dark:text-violet-400 hover:text-violet-700 dark:hover:text-violet-300 font-medium px-2 py-1 rounded disabled:opacity-50"
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}

// ── Category add/edit form ─────────────────────────────────────────────────────

function CategoryForm({
  initial,
  onSave,
  onCancel,
  saving,
  error,
  submitLabel,
  placeholder = "e.g. Groceries",
}: {
  initial?: { name: string; color: string };
  onSave: (data: { name: string; color: string }) => void;
  onCancel: () => void;
  saving: boolean;
  error?: string;
  submitLabel?: string;
  placeholder?: string;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [color, setColor] = useState(initial?.color ?? PRESET_COLORS[0]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const normalized = trimmed[0].toUpperCase() + trimmed.slice(1);
    onSave({ name: normalized, color });
  }

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-violet-200 dark:border-violet-800 p-4 space-y-3 mb-2">
      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">Name</label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={50}
          autoFocus
          className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
          placeholder={placeholder}
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-2">Color</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`w-7 h-7 rounded-full transition-transform ${
                color === c ? "ring-2 ring-offset-1 ring-violet-500 scale-110" : ""
              }`}
              style={{ backgroundColor: c }}
              aria-label={c}
            />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 dark:text-gray-500">Custom:</span>
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
          />
          <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">{color}</span>
        </div>
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 rounded px-2 py-1">{error}</p>
      )}

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving || !name.trim()}
          className="flex-1 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "Saving…" : submitLabel ?? (initial ? "Save" : "Add")}
        </button>
      </div>
    </div>
  );
}

// ── Inline budget editor ───────────────────────────────────────────────────────

function BudgetInlineForm({
  current,
  note,
  onSave,
  onRemove,
  onCancel,
  saving,
}: {
  current: { amount: number } | null;
  note?: string;
  onSave: (amount: number) => void;
  onRemove?: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [value, setValue] = useState(current ? String(current.amount) : "");
  const symbol = currencySymbol(useCurrency());

  function handleSave() {
    const n = parseFloat(value);
    if (!n || n <= 0) return;
    onSave(n);
  }

  return (
    <div className="border-t border-gray-100 dark:border-gray-800 px-4 py-3 bg-gray-50 dark:bg-gray-950 rounded-b-xl">
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
        Monthly budget{note ? <span className="text-gray-400 dark:text-gray-500"> · {note}</span> : null}
      </p>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 dark:text-gray-500">{symbol}</span>
          <input
            type="number"
            inputMode="decimal"
            min={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. 5000"
            autoFocus
            style={{ paddingLeft: `calc(1rem + ${symbol.length}ch)` }}
            className="w-full pr-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent bg-white dark:bg-gray-900"
          />
        </div>
        <button
          onClick={handleSave}
          disabled={saving || !value || parseFloat(value) <= 0}
          className="px-3 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
        >
          {saving ? "…" : "Save"}
        </button>
        {onRemove && (
          <button
            onClick={onRemove}
            disabled={saving}
            className="px-3 py-2 rounded-lg border border-red-200 dark:border-red-800/60 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50 text-sm transition-colors"
            title="Remove budget"
          >
            Remove
          </button>
        )}
        <button
          onClick={onCancel}
          className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 text-sm transition-colors"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
