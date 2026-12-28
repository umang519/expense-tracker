// How the Transactions screen names and groups entries. Pure so it can be
// unit-tested. Stored data keeps the bookkeeping fields (Dr/Cr + isInvestment).
import type { Transaction } from "@/lib/types";

export type TransactionKind = "spent" | "invested" | "received";

export interface TransactionTotals {
  spent: number;
  invested: number;
  received: number;
}

export interface TransactionYear {
  year: string;
  transactions: Transaction[];
}

/** Investments are money parked, not lost, so they're kept apart from spending. */
export function transactionKind({ type, isInvestment }: Pick<Transaction, "type" | "isInvestment">): TransactionKind {
  if (type === "Cr") return "received";
  return isInvestment ? "invested" : "spent";
}

/** The stored fields for a kind; the reverse of transactionKind. */
export function kindFields(kind: TransactionKind): Pick<Transaction, "type" | "isInvestment"> {
  return { type: kind === "received" ? "Cr" : "Dr", isInvestment: kind === "invested" };
}

export function transactionTotals(transactions: Transaction[]): TransactionTotals {
  const totals: TransactionTotals = { spent: 0, invested: 0, received: 0 };
  for (const transaction of transactions) {
    totals[transactionKind(transaction)] += transaction.amount;
  }
  return totals;
}

/** Newest year first; the order within a year is left as given. */
export function groupByYear(transactions: Transaction[]): TransactionYear[] {
  const byYear = new Map<string, Transaction[]>();
  for (const transaction of transactions) {
    const year = transaction.date.substring(0, 4);
    byYear.set(year, [...(byYear.get(year) ?? []), transaction]);
  }
  return [...byYear]
    .map(([year, items]) => ({ year, transactions: items }))
    .sort((a, b) => b.year.localeCompare(a.year));
}
