import { formatAmount } from "@/lib/format";
import type { YearlySummary } from "@/lib/data/summary";

interface Props {
  transactions: YearlySummary["transactions"];
  currency: string;
}

const CELL = "py-2.5 pl-2 text-right tabular-nums";

export function hasTransactions({ totalReceived, totalSpent, totalInvested }: Props["transactions"]): boolean {
  return totalReceived > 0 || totalSpent > 0 || totalInvested > 0;
}

export default function YearTransactions({ transactions, currency }: Props) {
  const { totalReceived, totalSpent, totalInvested, byMonth } = transactions;
  const net = totalReceived - totalSpent - totalInvested;
  const months = byMonth.filter((m) => m.received > 0 || m.spent > 0 || m.invested > 0);
  const cell = (amount: number) => (amount > 0 ? formatAmount(amount, currency) : "–");

  return (
    <section aria-labelledby="year-transactions">
      <h2 id="year-transactions" className="text-base font-semibold text-app-ink">Major transactions</h2>
      <p className="mb-2 text-sm text-app-muted">
        {net >= 0
          ? `${formatAmount(net, currency)} more came in than went out`
          : `${formatAmount(-net, currency)} more went out than came in`}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px] text-app-ink">
          <thead className="text-app-muted">
            <tr className="border-b border-app-line">
              <th scope="col" className="py-2 text-left font-medium">Month</th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">Received</th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">Invested</th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">Debited</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className="border-b border-app-line">
                <th scope="row" className="py-2.5 text-left font-medium">{m.label}</th>
                <td className={CELL}>{cell(m.received)}</td>
                <td className={CELL}>{cell(m.invested)}</td>
                <td className={CELL}>{cell(m.spent)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <th scope="row" className="py-2.5 text-left font-semibold">Total</th>
              <td className={CELL}>{cell(totalReceived)}</td>
              <td className={CELL}>{cell(totalInvested)}</td>
              <td className={CELL}>{cell(totalSpent)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
