import HeroBackLink from "@/components/HeroBackLink";
import HeroHeader from "@/components/HeroHeader";
import { formatAmount } from "@/lib/format";
import type { MonthOutlook } from "@/lib/recurringOverview";

interface Props {
  /** Null while loading, or when there is nothing to add up. */
  outlook: MonthOutlook | null;
  monthName: string;
  currency: string;
  onAdd: () => void;
}

export default function RecurringHero({ outlook, monthName, currency, onAdd }: Props) {
  return (
    <HeroHeader>
      <div className="flex min-h-11 items-center">
        <HeroBackLink href="/settings" label="Back to settings" />
        <h1 className="flex-1 text-base font-semibold">Recurring</h1>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add recurring expense"
          className="h-11 rounded-2xl bg-app-hero-control px-4 text-sm font-semibold"
        >
          Add
        </button>
      </div>

      {outlook ? (
        <>
          <p
            data-testid="recurring-total"
            className="mt-3 text-[2.75rem] font-semibold leading-[1.2] tracking-[-0.03em]"
          >
            {formatAmount(outlook.total, currency)}
          </p>
          <p className="mt-0.5 text-[15px] leading-snug text-balance text-app-hero-muted">
            recurring in {monthName}
            {outlook.upcoming > 0 && `, ${formatAmount(outlook.upcoming, currency)} still to come`}
          </p>
        </>
      ) : (
        <p className="mt-2 text-[15px] leading-snug text-app-hero-muted">
          Rent, SIPs and subscriptions, logged for you when they&apos;re due.
        </p>
      )}
    </HeroHeader>
  );
}
