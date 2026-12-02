// Client-side types for API responses

export interface CategorySummary {
  _id: string;
  name: string;
  color: string;
}

export interface PopulatedExpense {
  _id: string;
  date: string;
  amount: number;
  note?: string;
  categoryId: CategorySummary;
}

export interface Category {
  _id: string;
  name: string;
  color: string;
  sortOrder: number;
  isArchived: boolean;
  // Optional so responses cached before subcategories existed (service worker,
  // offline) still type-check — missing means top-level / no icon.
  parentId?: string | null;
  icon?: string | null;
  // Expenses logged on this exact category in the recent window (not
  // including its subcategories). Drives "most used first" ordering.
  usageCount?: number;
}
