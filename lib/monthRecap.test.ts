import { describe, it, expect } from "vitest";
import { buildMonthRecap } from "./monthRecap";

const spend = (day: number, name: string, amount: number) => ({
  _id: `${day}-${name}-${amount}`,
  date: `2026-12-${String(day).padStart(2, "0")}T00:00:00.000Z`,
  amount,
  categoryId: { _id: name, name, color: "#123456" },
});
const recap = (expenses: ReturnType<typeof spend>[], today = "2027-01-05") =>
  buildMonthRecap({ month: "2026-12", today, expenses });

describe("buildMonthRecap", () => {
  it("is null for an empty month", () => {
    expect(recap([])).toBeNull();
  });

  it("sums per category, largest first", () => {
    const result = recap([spend(1, "Travel", 100), spend(2, "Food", 200), spend(3, "Food", 100)]);
    expect(result?.total).toBe(400);
    expect(result?.shares.map((s) => [s.name, s.percent])).toEqual([["Food", "75%"], ["Travel", "25%"]]);
  });

  it("folds everything past the fourth category into Other", () => {
    const result = recap([60, 50, 40, 30, 15, 5].map((amount, i) => spend(1, `C${i}`, amount)));
    expect(result?.shares.map((s) => s.name)).toEqual(["C0", "C1", "C2", "C3", "Other"]);
    expect(result?.shares[4].total).toBe(20);
  });

  it("does not round a real share down to 0%", () => {
    expect(recap([spend(1, "Rent", 10000), spend(1, "Tea", 10)])?.shares[1].percent).toBe("<1%");
  });

  it("counts no-spend days from the first expense to the end of a past month", () => {
    expect(recap([spend(10, "Food", 1), spend(12, "Food", 1)])?.noSpendDays).toBe(20); // 11, 13–31
  });

  it("stops counting no-spend days at today in the current month", () => {
    expect(recap([spend(10, "Food", 1)], "2026-12-12")?.noSpendDays).toBe(2);
  });

  it("copes with an expense dated after today", () => {
    expect(recap([spend(20, "Food", 1)], "2026-12-12")?.noSpendDays).toBe(0);
  });
});
