// Made-up spending behind the pictures on the landing page. It goes through the
// same maths as real data, so what's shown is what the app would show.
import { buildMonthPace } from "@/lib/monthPace";
import { buildMonthRecap } from "@/lib/monthRecap";
import type { CategorySummary, PopulatedExpense } from "@/lib/types";

const MONTH = "2026-06";
const TODAY = "2026-06-18";
const BUDGET = 40_000;

const FOOD: CategorySummary = { _id: "food", name: "Food", color: "#F97316" };
const TRAVEL: CategorySummary = { _id: "travel", name: "Travel", color: "#3B82F6" };
const EXTRAS: CategorySummary = { _id: "extras", name: "Extras", color: "#8B5CF6" };

const SPENDING: [day: number, amount: number, category: CategorySummary][] = [
  [1, 1200, FOOD], [2, 340, TRAVEL], [3, 860, FOOD], [5, 2500, EXTRAS], [6, 420, FOOD],
  [7, 180, TRAVEL], [8, 1350, FOOD], [10, 3200, EXTRAS], [11, 540, FOOD], [12, 260, TRAVEL],
  [13, 980, FOOD], [14, 1650, FOOD], [15, 2400, TRAVEL], [17, 760, FOOD], [18, 1240, EXTRAS],
];

const expenses: PopulatedExpense[] = SPENDING.map(([day, amount, categoryId]) => ({
  _id: String(day),
  date: `${MONTH}-${String(day).padStart(2, "0")}T00:00:00.000Z`,
  amount,
  categoryId,
}));

export const samplePace = buildMonthPace({ month: MONTH, today: TODAY, expenses, budget: BUDGET });
export const sampleRecap = buildMonthRecap({ month: MONTH, today: TODAY, expenses });
