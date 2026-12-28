"use client";

import { useRef, useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import { useCurrency } from "@/components/CurrencyProvider";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { currencySymbol } from "@/lib/format";
import type { Budget, Category } from "@/lib/types";
import ColorPicker, { PRESET_COLORS } from "./ColorPicker";
import { useSaveCategory } from "./useCategories";

interface Props {
  /** The category to edit; left out when adding one. */
  category?: Category;
  budget?: Budget;
  /** Colours already taken, so a new category starts with a different one. */
  usedColors: string[];
  onClose: () => void;
}

function firstFreeColor(usedColors: string[]): string {
  const used = new Set(usedColors.map((color) => color.toUpperCase()));
  return (PRESET_COLORS.find((preset) => !used.has(preset.hex)) ?? PRESET_COLORS[0]).hex;
}

export default function CategorySheet({ category, budget, usedColors, onClose }: Props) {
  const symbol = currencySymbol(useCurrency());
  const [name, setName] = useState(category?.name ?? "");
  const [color, setColor] = useState(() => category?.color ?? firstFreeColor(usedColors));
  const [limit, setLimit] = useState(budget ? String(budget.amount) : "");
  const [invalid, setInvalid] = useState("");
  const limitRef = useRef<HTMLInputElement>(null);
  const save = useSaveCategory(category, budget, onClose);
  const error = invalid || save.error?.message;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setInvalid("Give the category a name");
    // A half-typed number reads as empty, which would otherwise remove the limit.
    if (limitRef.current?.validity.badInput || (limit && !(Number(limit) > 0))) {
      return setInvalid("Enter a limit above 0, or leave it empty");
    }
    setInvalid("");
    save.mutate({ name: name.trim(), color, limit: limit ? Number(limit) : null });
  }

  return (
    <BottomSheet title={category ? "Edit category" : "Add category"} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        <div>
          <label htmlFor="category-name" className={FIELD_LABEL}>Name</label>
          <input
            id="category-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            autoFocus={!category}
            placeholder="e.g. Groceries"
            className={FIELD}
          />
        </div>

        <div>
          <p className={FIELD_LABEL}>Colour</p>
          <ColorPicker value={color} onChange={setColor} />
        </div>

        <div>
          <label htmlFor="category-limit" className={FIELD_LABEL}>Monthly limit ({symbol}, optional)</label>
          <input
            ref={limitRef}
            id="category-limit"
            type="number"
            inputMode="decimal"
            step="any"
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder="No limit"
            className={`${FIELD} tabular-nums`}
          />
        </div>

        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}

        <button type="submit" disabled={save.isPending} className={PRIMARY_BUTTON}>
          {save.isPending ? "Saving…" : category ? "Save changes" : "Save category"}
        </button>
      </form>
    </BottomSheet>
  );
}
