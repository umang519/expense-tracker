import HeroHeader from "@/components/HeroHeader";
import { formatAmount } from "@/lib/format";
import type { TransactionTotals } from "@/lib/transactions";

interface Props {
  /** Null while loading, or when there is nothing to add up. */
  totals: TransactionTotals | null;
  currency: string;
  onAdd: () => void;
}

export default function TransactionsHero({ totals, currency, onAdd }: Props) {
  return (
    <HeroHeader>
      <div className="flex min-h-11 items-center justify-between">
        <h1 className="text-base font-semibold">Transactions</h1>
        <button
          type="button"
          onClick={onAdd}
          aria-label="Add transaction"
          className="h-11 rounded-2xl bg-app-hero-control px-4 text-sm font-semibold"
        >
          Add
        </button>
      </div>

      {totals ? (
        <>
          <p
            data-testid="transactions-spent"
            className="mt-3 text-[2.75rem] font-semibold leading-[1.2] tracking-[-0.03em]"
          >
            {formatAmount(totals.spent, currency)}
          </p>
          <p className="mt-0.5 text-[15px] leading-snug text-app-hero-muted">spent on big one-offs, all time</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-app-hero-control pt-4">
            <Figure label="Invested" value={formatAmount(totals.invested, currency)} />
            <Figure label="Received" value={formatAmount(totals.received, currency)} />
          </dl>
        </>
      ) : (
        <p className="mt-2 text-[15px] leading-snug text-app-hero-muted">
          Big one-off amounts, kept apart from your daily spending.
        </p>
      )}
    </HeroHeader>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[13px] text-app-hero-muted">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
