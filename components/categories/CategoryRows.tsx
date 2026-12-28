import RowMenu from "@/components/RowMenu";
import type { BudgetLookup } from "@/lib/budgets";
import { formatAmount } from "@/lib/format";
import type { Category } from "@/lib/types";

function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

interface ActiveProps {
  categories: Category[];
  limits: BudgetLookup["byCategory"];
  currency: string;
  onEdit: (category: Category) => void;
  onRemove: (id: string) => void;
}

export function ActiveCategories({ categories, limits, currency, onEdit, onRemove }: ActiveProps) {
  return (
    <ul>
      {categories.map((category) => {
        const limit = limits.get(category._id);
        return (
          <li key={category._id} className="flex min-h-14 items-center gap-3 py-1.5">
            <Dot color={category.color} />
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-app-ink">{category.name}</span>
            <span className="shrink-0 text-sm tabular-nums text-app-muted">
              {limit ? `${formatAmount(limit.amount, currency)} limit` : "No limit"}
            </span>
            <RowMenu
              confirmText="Past expenses keep this category. If it has none, it's deleted for good."
              deleteLabel="Remove"
              onEdit={() => onEdit(category)}
              onDelete={() => onRemove(category._id)}
            />
          </li>
        );
      })}
    </ul>
  );
}

interface ArchivedProps {
  categories: Category[];
  onRestore: (id: string) => void;
  disabled: boolean;
}

export function ArchivedCategories({ categories, onRestore, disabled }: ArchivedProps) {
  return (
    <section aria-labelledby="archived-categories" className="mt-8">
      <h2 id="archived-categories" className="text-[13px] font-semibold text-app-muted">Archived</h2>
      <p className="text-[13px] text-app-muted">Still on past expenses, but hidden when you add new ones.</p>
      <ul className="mt-1">
        {categories.map((category) => (
          <li key={category._id} className="flex min-h-14 items-center gap-3">
            <Dot color={category.color} />
            <span className="min-w-0 flex-1 truncate text-[15px] text-app-muted">{category.name}</span>
            <button
              type="button"
              onClick={() => onRestore(category._id)}
              disabled={disabled}
              aria-label={`Restore ${category.name}`}
              className="-mr-3 h-11 px-3 text-sm font-semibold text-app-accent disabled:opacity-50"
            >
              Restore
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
