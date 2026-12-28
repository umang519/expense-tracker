import HeroHeader from "@/components/HeroHeader";
import { formatAmount } from "@/lib/format";

interface Props {
  /** The overall monthly budget: null when none is set, undefined while loading. */
  budget: number | null | undefined;
  /** What the category limits add up to; 0 when there are none. */
  limits: number;
  currency: string;
  onAdd: () => void;
  onEditBudget: () => void;
}

export default function CategoriesHero({ budget, limits, currency, onAdd, onEditBudget }: Props) {
  return (
    <HeroHeader>
      <div className="flex min-h-11 items-center justify-between">
        <h1 className="text-base font-semibold">Categories</h1>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add category"
          className="h-11 rounded-2xl bg-app-hero-control px-4 text-sm font-semibold"
        >
          Add
        </button>
      </div>

      {budget === undefined && <div aria-busy="true" className="h-[132px]" />}
      {budget === null && (
        <>
          <p className="mt-2 text-[15px] leading-snug text-app-hero-muted">
            Set one budget for the whole month, and a limit on any category you want to watch.
          </p>
          <button
            type="button"
            onClick={onEditBudget}
            className="mb-1 mt-4 h-12 w-full rounded-2xl bg-app-hero-ink text-[15px] font-semibold text-app-hero"
          >
            Set a monthly budget
          </button>
        </>
      )}
      {typeof budget === "number" && (
        <>
          <p
            data-testid="overall-budget"
            className="mt-3 text-[2.75rem] font-semibold leading-[1.2] tracking-[-0.03em]"
          >
            {formatAmount(budget, currency)}
          </p>
          <p className="mt-0.5 text-[15px] leading-snug text-app-hero-muted">
            budget each month
            {limits > 0 && `. Category limits add up to ${formatAmount(limits, currency)}`}
          </p>
          <button
            type="button"
            onClick={onEditBudget}
            className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-app-hero-line underline underline-offset-4"
          >
            Change budget
          </button>
        </>
      )}
    </HeroHeader>
  );
}
