"use client";

import { useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import { useCurrency } from "@/components/CurrencyProvider";
import { AMOUNT_FIELD, DATE_FIELD, FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { currencySymbol, formatAmount } from "@/lib/format";
import { getDueDates, parseYmd, type RecurringFrequency } from "@/lib/recurring";
import { describeRepeat } from "@/lib/recurringOverview";
import { todayInIndia } from "@/lib/today";
import type { Category, RecurringEntry } from "@/lib/types";
import { useSaveRecurring } from "./useRecurring";

const FREQUENCIES: { value: RecurringFrequency; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "weekly", label: "Weekly" },
  { value: "weekdays", label: "Weekdays" },
];

const chip = (selected: boolean) =>
  `h-11 rounded-2xl text-sm font-semibold transition-colors ${
    selected ? "bg-app-ink text-app-surface" : "bg-app-field text-app-ink"
  }`;

interface Props {
  /** The recurring expense to edit; left out when adding one. */
  entry?: RecurringEntry;
  categories: Category[];
  onClose: () => void;
}

function initialForm(entry?: RecurringEntry) {
  return {
    amount: entry ? String(entry.amount) : "",
    categoryId: entry?.categoryId?._id ?? "",
    note: entry?.note ?? "",
    frequency: entry?.frequency ?? ("monthly" as RecurringFrequency),
    // India's day, because that's the one the server logs by.
    startDate: entry?.startDate.substring(0, 10) ?? todayInIndia(),
    endDate: entry?.endDate?.substring(0, 10) ?? "",
  };
}

type Form = ReturnType<typeof initialForm>;

function findProblem(form: Form): string {
  if (!(Number(form.amount) > 0)) return "Enter an amount above 0";
  if (!form.categoryId) return "Pick a category";
  if (!form.startDate) return "Pick a start date";
  if (form.endDate && form.endDate <= form.startDate) return "The end date has to be after the start date";
  return "";
}

/** Dates before today that saving would log. None for an entry that's paused or already up to date. */
function pastDates(form: Form, entry?: RecurringEntry): Date[] {
  if (!form.startDate || entry?.isActive === false) return [];
  const yesterday = new Date(parseYmd(todayInIndia()).getTime() - 24 * 60 * 60 * 1000);
  return getDueDates(
    form.frequency,
    parseYmd(form.startDate),
    form.endDate ? parseYmd(form.endDate) : null,
    entry?.lastGeneratedDate ? new Date(entry.lastGeneratedDate) : null,
    yesterday
  );
}

export default function RecurringSheet({ entry, categories, onClose }: Props) {
  const currency = useCurrency();
  const [form, setForm] = useState(() => initialForm(entry));
  const [invalid, setInvalid] = useState("");
  const save = useSaveRecurring(entry, onClose);
  const error = invalid || save.error?.message;
  const set = (change: Partial<Form>) => setForm((current) => ({ ...current, ...change }));
  const choices = categories.filter((c) => !c.isArchived || c._id === entry?.categoryId?._id);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = findProblem(form);
    setInvalid(problem);
    if (problem) return;
    save.mutate({ ...form, amount: Number(form.amount), note: form.note.trim(), endDate: form.endDate || null });
  }

  return (
    <BottomSheet title={entry ? "Edit recurring expense" : "Add recurring expense"} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        <div>
          <label htmlFor="recurring-amount" className={FIELD_LABEL}>Amount ({currencySymbol(currency)})</label>
          <input
            id="recurring-amount"
            type="number"
            inputMode="decimal"
            step="any"
            value={form.amount}
            onChange={(e) => set({ amount: e.target.value })}
            autoFocus={!entry}
            placeholder="0"
            className={AMOUNT_FIELD}
          />
        </div>

        <CategoryChoice categories={choices} value={form.categoryId} onChange={(categoryId) => set({ categoryId })} />

        <div>
          <p className={FIELD_LABEL}>Repeats</p>
          <div role="group" aria-label="Repeats" className="grid grid-cols-3 gap-1.5">
            {FREQUENCIES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={form.frequency === value}
                onClick={() => set({ frequency: value })}
                className={chip(form.frequency === value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-app-muted">{describeRepeat(form.frequency, form.startDate)}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="recurring-start" className={FIELD_LABEL}>Starts</label>
            <input
              id="recurring-start"
              type="date"
              value={form.startDate}
              onChange={(e) => set({ startDate: e.target.value })}
              className={DATE_FIELD}
            />
          </div>
          <div>
            <label htmlFor="recurring-end" className={FIELD_LABEL}>Ends (optional)</label>
            <input
              id="recurring-end"
              type="date"
              value={form.endDate}
              min={form.startDate}
              onChange={(e) => set({ endDate: e.target.value })}
              className={DATE_FIELD}
            />
          </div>
        </div>

        <div>
          <label htmlFor="recurring-note" className={FIELD_LABEL}>Note (optional)</label>
          <input
            id="recurring-note"
            type="text"
            value={form.note}
            onChange={(e) => set({ note: e.target.value })}
            maxLength={200}
            placeholder="e.g. House rent"
            className={FIELD}
          />
        </div>

        <PastNotice dates={pastDates(form, entry)} amount={Number(form.amount)} currency={currency} />
        {entry?.lastGeneratedDate && (
          <p className="text-[13px] text-app-muted">Expenses it already logged won&apos;t change.</p>
        )}
        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}

        <button type="submit" disabled={save.isPending} className={PRIMARY_BUTTON}>
          {save.isPending ? "Saving…" : entry ? "Save changes" : "Save recurring expense"}
        </button>
      </form>
    </BottomSheet>
  );
}

interface CategoryChoiceProps {
  categories: Category[];
  value: string;
  onChange: (id: string) => void;
}

function CategoryChoice({ categories, value, onChange }: CategoryChoiceProps) {
  return (
    <div>
      <p className={FIELD_LABEL}>Category</p>
      {categories.length === 0 && <p className="text-sm text-app-ink">Add a category first, from the Categories tab.</p>}
      <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
        {categories.map((category) => (
          <button
            key={category._id}
            type="button"
            aria-pressed={value === category._id}
            onClick={() => onChange(category._id)}
            className={`flex max-w-full items-center gap-1.5 px-3 ${chip(value === category._id)}`}
          >
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: category.color }} />
            <span className="truncate">{category.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// A start date in the past logs every date since then, so say so before it happens.
function PastNotice({ dates, amount, currency }: { dates: Date[]; amount: number; currency: string }) {
  if (dates.length === 0) return null;
  const total = amount > 0 ? `, ${formatAmount(amount * dates.length, currency)} in total` : "";
  const since = dates[0].toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <p role="status" className="rounded-2xl bg-app-warn-soft px-4 py-3 text-sm text-app-warn">
      This also logs {dates.length} past {dates.length === 1 ? "expense" : "expenses"} since {since}{total}. To skip
      {dates.length === 1 ? " it" : " them"}, start from today.
    </p>
  );
}
