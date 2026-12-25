import RowMenu from "@/components/RowMenu";
import { formatAmount } from "@/lib/format";
import { groupByYear, transactionKind, type TransactionKind } from "@/lib/transactions";
import type { Transaction } from "@/lib/types";

interface Props {
  transactions: Transaction[];
  currency: string;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: string) => void;
}

const KIND_LABEL: Record<TransactionKind, string> = {
  spent: "Spent",
  invested: "Invested",
  received: "Received",
};

// Stored as UTC midnight of the calendar day, so it has to be read back in UTC.
function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export default function TransactionYears({ transactions, currency, onEdit, onDelete }: Props) {
  return (
    <div className="space-y-6">
      {groupByYear(transactions).map(({ year, transactions: items }) => (
        <section key={year} aria-labelledby={`transactions-${year}`}>
          <h2 id={`transactions-${year}`} className="text-[13px] font-semibold text-app-muted">{year}</h2>
          <ul>
            {items.map((transaction) => {
              const kind = transactionKind(transaction);
              return (
                <li key={transaction._id} className="flex min-h-16 items-center gap-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold text-app-ink">{transaction.description}</p>
                    <p className="text-[13px] text-app-muted">
                      {formatDay(transaction.date)} · {KIND_LABEL[kind]}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[15px] font-semibold tabular-nums ${
                      kind === "received" ? "text-app-accent" : "text-app-ink"
                    }`}
                  >
                    {kind === "received" && "+"}
                    {formatAmount(transaction.amount, currency)}
                  </span>
                  <RowMenu
                    confirmText="Delete this transaction?"
                    onEdit={() => onEdit(transaction)}
                    onDelete={() => onDelete(transaction._id)}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
