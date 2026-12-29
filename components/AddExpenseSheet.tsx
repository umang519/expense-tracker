"use client";

import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Category, PopulatedExpense } from "@/lib/types";
import { clientFetch } from "@/lib/client-fetch";
import { enqueue } from "@/lib/offlineQueue";
import { currencySymbol } from "@/lib/format";
import { useCurrency } from "./CurrencyProvider";

function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function fetchCategories(): Promise<Category[]> {
  const res = await clientFetch("/api/categories");
  if (!res.ok) throw new Error("Failed to load categories");
  return (await res.json()).categories;
}

function getRecentIds(): string[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem("recentCategories") ?? "[]"); }
  catch { return []; }
}

function saveRecentId(id: string) {
  const prev = getRecentIds().filter((x) => x !== id);
  localStorage.setItem("recentCategories", JSON.stringify([id, ...prev].slice(0, 6)));
}

function sortByRecent(cats: Category[]): Category[] {
  const ids = getRecentIds();
  return [...cats].sort((a, b) => {
    const ai = ids.indexOf(a._id), bi = ids.indexOf(b._id);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

/** A copy of the expense that hasn't reached the server, so it can't be changed there. */
const isUnsynced = (expense: PopulatedExpense) => /^(pending|optimistic)-/.test(expense._id);

// Only new expenses can wait on this device. Changes to saved ones need the
// server, so they say so instead of sitting on "Saving…" until it's back.
function requireOnline(message: string) {
  if (!navigator.onLine) throw new Error(message);
}

const KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", ".", "0", "⌫"];

type NewExpense = Parameters<typeof enqueue>[0];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialExpense?: PopulatedExpense;
}

export default function AddExpenseSheet({ isOpen, onClose, initialExpense }: Props) {
  const qc = useQueryClient();
  const isEdit = !!initialExpense;
  const keepOpenRef = useRef(false);
  const symbol = currencySymbol(useCurrency());

  const { data: allCategories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
    enabled: isOpen,
  });

  const categories = allCategories.filter(
    (c) => !c.isArchived || (isEdit && c._id === initialExpense?.categoryId._id)
  );
  const sortedCategories = sortByRecent(categories);

  // Quick-fill: last 3 unique (category + amount) combos from this month's cache
  const cachedExpenses =
    qc.getQueryData<PopulatedExpense[]>(["expenses", todayString().substring(0, 7)]) ?? [];
  const quickFills = cachedExpenses
    .reduce<PopulatedExpense[]>((acc, exp) => {
      const key = `${exp.categoryId._id}|${exp.amount}`;
      if (!acc.find((e) => `${e.categoryId._id}|${e.amount}` === key)) acc.push(exp);
      return acc;
    }, [])
    .slice(0, 3);

  const [date, setDate] = useState(todayString);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [mergeCandidate, setMergeCandidate] = useState<PopulatedExpense | null>(null);

  // Pre-select first (most-recent) category when categories load
  useEffect(() => {
    if (sortedCategories.length > 0 && !categoryId && !isEdit) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCategoryId(sortedCategories[0]._id);
    }
  }, [sortedCategories, categoryId, isEdit]);

  // Reset / pre-fill when sheet opens or edit target changes
  useEffect(() => {
    if (!isOpen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError("");
    setMergeCandidate(null);
    if (initialExpense) {
      setDate(initialExpense.date.substring(0, 10));
      setCategoryId(initialExpense.categoryId._id);
      setAmount(String(initialExpense.amount));
      setNote(initialExpense.note ?? "");
    } else {
      setDate(todayString());
      setAmount("");
      setNote("");
      setCategoryId(sortByRecent(categories)[0]?._id ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialExpense]);

  // ── Keypad ─────────────────────────────────────────────────────────────────

  function handleKey(key: string) {
    setError("");
    if (key === "⌫") { setAmount((p) => p.slice(0, -1)); return; }
    if (key === ".") {
      if (amount.includes(".")) return;
      setAmount((p) => (p === "" ? "0." : p + "."));
      return;
    }
    const parts = amount.split(".");
    if (parts.length === 2 && parts[1].length >= 2) return; // max 2 decimal places
    if (amount === "0") { setAmount(key); return; }
    setAmount((p) => p + key);
  }

  function applyQuickFill(exp: PopulatedExpense) {
    setAmount(String(exp.amount));
    setCategoryId(exp.categoryId._id);
    setNote(exp.note ?? "");
    setError("");
  }

  // ── Add mutation ────────────────────────────────────────────────────────────

  const addMutation = useMutation({
    mutationFn: async (data: {
      date: string; categoryId: string; amount: number; note?: string;
    }) => {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error ?? "Failed to add expense"); }
      return (await res.json()).expense as PopulatedExpense;
    },
    onMutate: async (newData) => {
      const m = newData.date.substring(0, 7);
      await qc.cancelQueries({ queryKey: ["expenses", m] });
      const prev = qc.getQueryData<PopulatedExpense[]>(["expenses", m]);
      const cat = categories.find((c) => c._id === newData.categoryId);
      const optimistic: PopulatedExpense = {
        _id: `optimistic-${Date.now()}`,
        date: newData.date + "T00:00:00.000Z",
        amount: newData.amount,
        note: newData.note,
        categoryId: cat
          ? { _id: cat._id, name: cat.name, color: cat.color }
          : { _id: newData.categoryId, name: "…", color: "#d1d5db" },
      };
      qc.setQueryData<PopulatedExpense[]>(["expenses", m], (old) => [optimistic, ...(old ?? [])]);
      return { prev, month: m };
    },
    onError: (err, _vars, ctx) => {
      if (ctx) qc.setQueryData(["expenses", ctx.month], ctx.prev);
      setError(err.message);
    },
    onSuccess: (_data, vars) => {
      saveRecentId(vars.categoryId);
      if (keepOpenRef.current) {
        setAmount("");
        setNote("");
        setError("");
        keepOpenRef.current = false;
      } else {
        onClose();
      }
    },
    onSettled: (_data, _err, vars) => {
      const m = vars.date.substring(0, 7);
      qc.invalidateQueries({ queryKey: ["expenses", m] });
      qc.invalidateQueries({ queryKey: ["summary"] });
    },
  });

  // ── Edit mutation ────────────────────────────────────────────────────────────

  const editMutation = useMutation({
    networkMode: "always",
    mutationFn: async (data: {
      date: string; categoryId: string; amount: number; note?: string;
    }) => {
      requireOnline("You're offline. Changes can be saved once you're back.");
      const res = await fetch(`/api/expenses/${initialExpense!._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error ?? "Failed to update expense"); }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  // ── Merge mutation ──────────────────────────────────────────────────────────

  const mergeMutation = useMutation({
    networkMode: "always",
    mutationFn: async (data: {
      id: string; date: string; categoryId: string; amount: number; note?: string;
    }) => {
      requireOnline("You're offline, so this can't be merged. Choose Keep separate to save it.");
      const res = await fetch(`/api/expenses/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: data.date, categoryId: data.categoryId, amount: data.amount, note: data.note }),
      });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error ?? "Failed to merge"); }
    },
    onSuccess: (_data, vars) => {
      saveRecentId(vars.categoryId);
      qc.invalidateQueries({ queryKey: ["expenses"] });
      qc.invalidateQueries({ queryKey: ["summary"] });
      onClose();
    },
    onError: (err) => setError(err.message),
  });

  const isPending = addMutation.isPending || editMutation.isPending || mergeMutation.isPending;

  /** Keeps a new expense on this device until there's a connection (see OfflineSyncProvider). */
  function queueExpense(payload: NewExpense, keepOpen: boolean) {
    const cat = categories.find((c) => c._id === payload.categoryId);
    const pending = enqueue(payload);
    const optimistic: PopulatedExpense = {
      _id: `pending-${pending.id}`,
      date: payload.date + "T00:00:00.000Z",
      amount: payload.amount,
      note: payload.note || undefined,
      categoryId: cat
        ? { _id: cat._id, name: cat.name, color: cat.color }
        : { _id: payload.categoryId, name: "…", color: "#d1d5db" },
    };
    qc.setQueryData<PopulatedExpense[]>(["expenses", payload.date.substring(0, 7)], (old) => [optimistic, ...(old ?? [])]);
    saveRecentId(payload.categoryId);
    if (keepOpen) {
      setAmount("");
      setNote("");
    } else {
      onClose();
    }
  }

  function saveNew(payload: NewExpense, keepOpen: boolean) {
    setError("");
    if (!navigator.onLine) {
      queueExpense(payload, keepOpen);
      return;
    }
    keepOpenRef.current = keepOpen;
    addMutation.mutate(payload);
  }

  function handleSave(keepOpen: boolean) {
    setError("");
    const parsed = parseFloat(amount);
    if (!amount || isNaN(parsed) || parsed <= 0) { setError("Enter a valid amount"); return; }
    // The chosen one can be gone: deleted or, for a repeated expense, archived.
    const isGone = allCategories.length > 0 && !categories.some((c) => c._id === categoryId);
    if (!categoryId || isGone) { setError("Select a category"); return; }

    const payload = { date, categoryId, amount: parsed, note: note.trim() };
    if (isEdit) { editMutation.mutate(payload); return; }

    // Offer to merge with a same-category, same-date entry. Merging changes a
    // saved expense, so it's only offered when that can work.
    const duplicate = cachedExpenses.find(
      (e) => e.categoryId._id === categoryId && e.date.substring(0, 10) === date && !isUnsynced(e)
    );
    if (duplicate && navigator.onLine) { setMergeCandidate(duplicate); return; }

    saveNew(payload, keepOpen);
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-sheet-title"
        className="mx-auto flex max-h-[94dvh] w-full max-w-lg flex-col rounded-t-[28px] bg-app-surface text-app-ink"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between pl-5 pr-2.5 pt-3">
          <h2 id="expense-sheet-title" className="text-lg font-semibold">
            {isEdit ? "Edit expense" : "Add expense"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center text-app-muted"
            aria-label="Close"
          >
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Only the details scroll; the keypad and save buttons stay in reach
            however many categories there are. */}
        <div className="min-h-0 space-y-4 overflow-y-auto px-5 pb-4">
          <p
            aria-live="polite"
            data-testid="expense-amount"
            className={`text-[3.5rem] font-semibold leading-tight tracking-[-0.03em] tabular-nums ${amount ? "" : "text-app-muted"}`}
          >
            {symbol}{amount || "0"}
          </p>

          {!isEdit && quickFills.length > 0 && (
            <div>
              <p className="mb-1.5 text-[13px] text-app-muted">Repeat a recent one</p>
              <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
                {quickFills.map((exp) => (
                  <button
                    key={exp._id}
                    type="button"
                    onClick={() => applyQuickFill(exp)}
                    className="flex h-11 max-w-56 shrink-0 select-none items-center gap-1.5 rounded-2xl border border-app-line px-3.5 text-sm active:bg-app-field"
                  >
                    <span className="font-semibold">{symbol}{exp.amount}</span>
                    <span className="truncate text-app-muted">{exp.note || exp.categoryId.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
            {sortedCategories.map((cat) => {
              const selected = categoryId === cat._id;
              return (
                <button
                  key={cat._id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setCategoryId(cat._id)}
                  className={`flex h-11 select-none items-center gap-1.5 rounded-2xl px-3 text-sm font-semibold transition-colors ${
                    selected ? "bg-app-ink text-app-surface" : "bg-app-field text-app-ink"
                  }`}
                >
                  <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: cat.color }} />
                  {cat.name}
                </button>
              );
            })}
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor="expense-date" className="mb-1 block text-[13px] text-app-muted">Date</label>
              <input
                id="expense-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                // The browser's own calendar icon is stretched, invisible, over the
                // whole field: it's unreadable in dark mode, and this way a tap
                // anywhere opens the picker.
                className="relative h-11 w-full rounded-2xl bg-app-field px-3 text-sm focus:outline-none focus:ring-2 focus:ring-app-accent [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:opacity-0"
              />
            </div>
            <div className="flex-1">
              <label htmlFor="expense-note" className="mb-1 block text-[13px] text-app-muted">Note (optional)</label>
              <input
                id="expense-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                placeholder="e.g. lunch…"
                className="h-11 w-full rounded-2xl bg-app-field px-3 text-sm placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-app-danger-soft px-4 py-2.5 text-sm text-app-danger">{error}</p>
          )}

          {mergeCandidate && (
            <div role="alert" className="rounded-2xl bg-app-warn-soft p-4">
              <p className="mb-3 text-sm font-medium text-app-warn">
                {symbol}{mergeCandidate.amount} {mergeCandidate.categoryId.name} already logged on this date
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={mergeMutation.isPending}
                  onClick={() =>
                    mergeMutation.mutate({
                      id: mergeCandidate._id,
                      date: mergeCandidate.date.substring(0, 10),
                      categoryId: mergeCandidate.categoryId._id,
                      amount: mergeCandidate.amount + parseFloat(amount),
                      note: mergeCandidate.note,
                    })
                  }
                  className="h-11 flex-1 rounded-2xl bg-app-ink text-sm font-semibold text-app-surface disabled:opacity-50"
                >
                  {mergeMutation.isPending ? "Merging…" : `Merge into ${symbol}${mergeCandidate.amount + (parseFloat(amount) || 0)}`}
                </button>
                <button
                  type="button"
                  disabled={addMutation.isPending}
                  onClick={() => {
                    setMergeCandidate(null);
                    saveNew({ date, categoryId, amount: parseFloat(amount), note: note.trim() }, false);
                  }}
                  className="h-11 flex-1 rounded-2xl border border-app-line bg-app-surface text-sm font-semibold disabled:opacity-50"
                >
                  Keep separate
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div className="grid grid-cols-3 gap-1">
            {KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-label={key === "⌫" ? "Delete last digit" : undefined}
                onClick={() => handleKey(key)}
                className="h-[3.25rem] select-none rounded-2xl text-2xl font-medium transition-colors active:bg-app-field"
              >
                {key}
              </button>
            ))}
          </div>

          <div className="mt-3 flex gap-2">
            {!isEdit && (
              <button
                type="button"
                onClick={() => handleSave(true)}
                disabled={isPending}
                className="h-[3.25rem] flex-1 rounded-2xl border border-app-accent text-[15px] font-semibold text-app-accent disabled:opacity-50"
              >
                Save and add more
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={isPending}
              className="h-[3.25rem] flex-1 rounded-2xl bg-app-accent-fill text-[15px] font-semibold text-white disabled:opacity-60"
            >
              {isPending ? "Saving…" : isEdit ? "Save changes" : "Add expense"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
