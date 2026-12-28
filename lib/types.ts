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
}

export interface Transaction {
  _id: string;
  date: string;
  amount: number;
  type: "Dr" | "Cr";
  description: string;
  isInvestment: boolean;
}

/** A monthly limit. categoryId is null for the overall one. */
export interface Budget {
  _id: string;
  categoryId: string | null;
  amount: number;
}
