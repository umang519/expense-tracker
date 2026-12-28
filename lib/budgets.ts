// How the Categories screen reads budgets. Pure so it can be unit-tested.
import type { Budget, Category } from "@/lib/types";

export interface BudgetLookup {
  overall: Budget | null;
  byCategory: Map<string, Budget>;
}

export function lookupBudgets(budgets: Budget[]): BudgetLookup {
  const lookup: BudgetLookup = { overall: null, byCategory: new Map() };
  for (const budget of budgets) {
    if (budget.categoryId === null) lookup.overall = budget;
    else lookup.byCategory.set(budget.categoryId, budget);
  }
  return lookup;
}

/**
 * What the given categories' limits add up to. Pass only the active ones:
 * a category's budget outlives it when it's archived or deleted.
 */
export function limitsTotal(categories: Category[], byCategory: BudgetLookup["byCategory"]): number {
  return categories.reduce((sum, category) => sum + (byCategory.get(category._id)?.amount ?? 0), 0);
}
