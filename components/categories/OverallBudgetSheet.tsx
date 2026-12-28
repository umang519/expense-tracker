"use client";

import { useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import { useCurrency } from "@/components/CurrencyProvider";
import { AMOUNT_FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { currencySymbol } from "@/lib/format";
import type { Budget } from "@/lib/types";
import { useSaveOverallBudget } from "./useCategories";

interface Props {
  budget?: Budget;
  onClose: () => void;
}

export default function OverallBudgetSheet({ budget, onClose }: Props) {
  const symbol = currencySymbol(useCurrency());
  const [amount, setAmount] = useState(budget ? String(budget.amount) : "");
  const [invalid, setInvalid] = useState("");
  const save = useSaveOverallBudget(budget, onClose);
  const error = invalid || save.error?.message;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setInvalid("Enter an amount above 0");
    setInvalid("");
    save.mutate(Number(amount));
  }

  return (
    <BottomSheet title="Monthly budget" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        <p className="text-[15px] text-app-muted">
          For all your spending together. It repeats every month, and Home shows how you&apos;re pacing against it.
        </p>
        <div>
          <label htmlFor="overall-budget" className={FIELD_LABEL}>Amount ({symbol})</label>
          <input
            id="overall-budget"
            type="number"
            inputMode="decimal"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            placeholder="0"
            className={AMOUNT_FIELD}
          />
        </div>

        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}

        <button type="submit" disabled={save.isPending} className={PRIMARY_BUTTON}>
          {save.isPending ? "Saving…" : "Save budget"}
        </button>
        {budget && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => save.mutate(null)}
            className="h-11 w-full text-sm font-semibold text-app-danger disabled:opacity-60"
          >
            Remove budget
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
