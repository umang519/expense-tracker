import { describe, it, expect } from "vitest";
import { buildMonthPace, daysInMonth, describePace } from "./monthPace";

const MONTH = "2026-12";
const TODAY = "2026-12-24";
const at = (day: number, amount: number, month = MONTH) => ({
  date: `${month}-${String(day).padStart(2, "0")}T00:00:00.000Z`,
  amount,
});

describe("daysInMonth", () => {
  it.each([["2026-02", 28], ["2028-02", 29], ["2026-04", 30], ["2026-12", 31]])("%s has %i days", (m, n) => {
    expect(daysInMonth(m)).toBe(n);
  });
});

describe("buildMonthPace", () => {
  it("accumulates per day and spreads what is left over the remaining days, today included", () => {
    const pace = buildMonthPace({ month: MONTH, today: TODAY, budget: 45000, expenses: [at(24, 640), at(5, 30000), at(5, 1000)] });
    expect(pace.points).toHaveLength(24);
    expect(pace.points[3].total).toBe(0);
    expect(pace.points[4].total).toBe(31000);
    expect(pace.total).toBe(31640);
    expect(pace.remaining).toBe(13360);
    expect(pace.perDay).toBe(1670); // 13,360 over 8 days
  });

  it("extends the curve to expenses dated after today", () => {
    const pace = buildMonthPace({ month: MONTH, today: TODAY, budget: null, expenses: [at(28, 500)] });
    expect(pace.points).toHaveLength(28);
    expect(pace.total).toBe(500);
  });

  it("covers the whole month and has no daily figure for a past month", () => {
    const pace = buildMonthPace({ month: "2026-11", today: TODAY, budget: 1000, expenses: [at(3, 400, "2026-11")] });
    expect(pace.points).toHaveLength(30);
    expect(pace.todayDay).toBeNull();
    expect(pace.perDay).toBeNull();
  });

  it("ignores expenses from other months", () => {
    const pace = buildMonthPace({ month: MONTH, today: TODAY, budget: null, expenses: [at(3, 400, "2026-11")] });
    expect(pace.total).toBe(0);
  });

  it("has no daily figure once over budget", () => {
    const pace = buildMonthPace({ month: MONTH, today: TODAY, budget: 100, expenses: [at(1, 101)] });
    expect(pace.remaining).toBe(-1);
    expect(pace.perDay).toBeNull();
  });
});

describe("describePace", () => {
  const say = (over: Partial<Parameters<typeof buildMonthPace>[0]>) =>
    describePace(buildMonthPace({ month: MONTH, today: TODAY, budget: 45000, expenses: [at(1, 31640)], ...over }), "INR");

  it.each([
    ["within budget", {}, "of ₹45,000, with ₹1,670 a day left"],
    ["last day", { today: "2026-12-31" }, "of ₹45,000, with ₹13,360 left for today"],
    ["exactly on budget", { expenses: [at(1, 45000)] }, "of ₹45,000, with ₹0 a day left"],
    ["over budget", { expenses: [at(1, 47400)] }, "₹2,400 over your ₹45,000 budget"],
    ["past month within budget", { today: "2027-01-02" }, "₹13,360 under your ₹45,000 budget"],
    ["past month with a budget but no spending", { today: "2027-01-02", expenses: [] }, "Nothing spent"],
    ["no budget", { budget: null }, "spent so far this month"],
    ["no budget, nothing spent", { budget: null, expenses: [] }, "Nothing spent this month yet"],
    ["no budget, past month", { budget: null, today: "2027-01-02" }, "total spent"],
  ])("%s", (_name, over, expected) => {
    expect(say(over)).toBe(expected);
  });
});
