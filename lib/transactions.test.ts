import { describe, expect, it } from "vitest";
import type { Transaction } from "@/lib/types";
import { groupByYear, kindFields, transactionKind, transactionTotals } from "./transactions";

function transaction(fields: Partial<Transaction>): Transaction {
  return {
    _id: "1",
    date: "2026-01-15T00:00:00.000Z",
    amount: 100,
    type: "Dr",
    description: "Laptop",
    isInvestment: false,
    ...fields,
  };
}

describe("transactionKind", () => {
  it.each([
    ["Dr", false, "spent"],
    ["Dr", true, "invested"],
    ["Cr", false, "received"],
    ["Cr", true, "received"], // the API allows this pair; money in is never an investment
  ] as const)("reads %s with isInvestment %s as %s", (type, isInvestment, kind) => {
    expect(transactionKind({ type, isInvestment })).toBe(kind);
  });

  it.each(["spent", "invested", "received"] as const)("round-trips %s through the stored fields", (kind) => {
    expect(transactionKind(kindFields(kind))).toBe(kind);
  });
});

describe("transactionTotals", () => {
  it("adds up each kind separately", () => {
    const totals = transactionTotals([
      transaction({ amount: 100 }),
      transaction({ amount: 50 }),
      transaction({ amount: 1000, isInvestment: true }),
      transaction({ amount: 700, type: "Cr" }),
    ]);
    expect(totals).toEqual({ spent: 150, invested: 1000, received: 700 });
  });

  it("is all zeros without transactions", () => {
    expect(transactionTotals([])).toEqual({ spent: 0, invested: 0, received: 0 });
  });
});

describe("groupByYear", () => {
  it("puts the newest year first and keeps the order within a year", () => {
    const groups = groupByYear([
      transaction({ _id: "a", date: "2025-12-31T00:00:00.000Z" }),
      transaction({ _id: "b", date: "2026-03-01T00:00:00.000Z" }),
      transaction({ _id: "c", date: "2025-01-01T00:00:00.000Z" }),
    ]);
    expect(groups.map((g) => [g.year, g.transactions.map((t) => t._id)])).toEqual([
      ["2026", ["b"]],
      ["2025", ["a", "c"]],
    ]);
  });
});
