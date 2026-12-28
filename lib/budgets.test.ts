import { describe, expect, it } from "vitest";
import type { Budget, Category } from "@/lib/types";
import { limitsTotal, lookupBudgets } from "./budgets";

const budgets: Budget[] = [
  { _id: "b1", categoryId: null, amount: 40000 },
  { _id: "b2", categoryId: "food", amount: 8000 },
  { _id: "b3", categoryId: "travel", amount: 3000 },
];

function category(id: string): Category {
  return { _id: id, name: id, color: "#F97316", sortOrder: 0, isArchived: false };
}

describe("lookupBudgets", () => {
  it("keeps the overall budget apart from the category limits", () => {
    const { overall, byCategory } = lookupBudgets(budgets);
    expect(overall?.amount).toBe(40000);
    expect([...byCategory.keys()]).toEqual(["food", "travel"]);
  });

  it("has no overall budget when none is set", () => {
    expect(lookupBudgets([]).overall).toBeNull();
  });
});

describe("limitsTotal", () => {
  const { byCategory } = lookupBudgets(budgets);

  it("adds up limits, counting categories without one as nothing", () => {
    expect(limitsTotal([category("food"), category("travel"), category("extras")], byCategory)).toBe(11000);
  });

  it("ignores limits left behind by categories that aren't listed", () => {
    expect(limitsTotal([category("food")], byCategory)).toBe(8000);
  });
});
