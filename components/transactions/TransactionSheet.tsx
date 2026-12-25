"use client";

import { useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import { useCurrency } from "@/components/CurrencyProvider";
import { currencySymbol } from "@/lib/format";
import { kindFields, transactionKind, type TransactionKind } from "@/lib/transactions";
import type { Transaction } from "@/lib/types";
import { useSaveTransaction } from "./useTransactions";

const KINDS: { kind: TransactionKind; label: string; hint: string }[] = [
  { kind: "spent", label: "Spent", hint: "Money that's gone, like a laptop or a wedding gift." },
  { kind: "invested", label: "Invested", hint: "Money you've parked, like an FD or mutual fund." },
  { kind: "received", label: "Received", hint: "Money that came in, like a bonus or a matured FD." },
];

const FIELD =
  "h-12 w-full rounded-2xl bg-app-field px-3.5 text-[15px] placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent";
const LABEL = "mb-1 block text-[13px] text-app-muted";

// The device's own date, as in the add-expense sheet: it's what the user sees on their phone.
function todayString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

interface Props {
  /** The transaction to edit; left out when adding one. */
  initial?: Transaction;
  onClose: () => void;
}

export default function TransactionSheet({ initial, onClose }: Props) {
  const symbol = currencySymbol(useCurrency());
  const [kind, setKind] = useState<TransactionKind>(initial ? transactionKind(initial) : "spent");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [date, setDate] = useState(initial ? initial.date.substring(0, 10) : todayString);
  const [invalid, setInvalid] = useState("");
  const save = useSaveTransaction(initial?._id, onClose);
  const error = invalid || save.error?.message;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = Number(amount);
    if (!(parsed > 0)) return setInvalid("Enter an amount above 0");
    if (!description.trim()) return setInvalid("Add a short description");
    if (!date) return setInvalid("Pick a date");
    setInvalid("");
    save.mutate({ date, amount: parsed, description: description.trim(), ...kindFields(kind) });
  }

  return (
    <BottomSheet title={initial ? "Edit transaction" : "Add transaction"} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        <div>
          <div role="group" aria-label="Type" className="grid grid-cols-3 gap-1.5">
            {KINDS.map((option) => (
              <button
                key={option.kind}
                type="button"
                aria-pressed={kind === option.kind}
                onClick={() => setKind(option.kind)}
                className={`h-11 rounded-2xl text-sm font-semibold transition-colors ${
                  kind === option.kind ? "bg-app-ink text-app-surface" : "bg-app-field text-app-ink"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-[13px] text-app-muted">{KINDS.find((option) => option.kind === kind)?.hint}</p>
        </div>

        <div>
          <label htmlFor="transaction-amount" className={LABEL}>Amount ({symbol})</label>
          <input
            id="transaction-amount"
            type="number"
            inputMode="decimal"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus={!initial}
            placeholder="0"
            className="h-16 w-full rounded-2xl bg-app-field px-3.5 text-3xl font-semibold tracking-[-0.02em] tabular-nums placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-app-accent"
          />
        </div>

        <div>
          <label htmlFor="transaction-description" className={LABEL}>Description</label>
          <input
            id="transaction-description"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            placeholder="e.g. FD for 444 days"
            className={FIELD}
          />
        </div>

        <div>
          <label htmlFor="transaction-date" className={LABEL}>Date</label>
          <input
            id="transaction-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            // Same trick as the add-expense sheet: the invisible calendar icon covers the field.
            className={`${FIELD} relative [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:opacity-0`}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-2xl bg-app-danger-soft px-4 py-2.5 text-sm text-app-danger">{error}</p>
        )}

        <button
          type="submit"
          disabled={save.isPending}
          className="h-[3.25rem] w-full rounded-2xl bg-app-accent-fill text-[15px] font-semibold text-white disabled:opacity-60"
        >
          {save.isPending ? "Saving…" : initial ? "Save changes" : "Save transaction"}
        </button>
      </form>
    </BottomSheet>
  );
}
