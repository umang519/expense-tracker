import { describe, it, expect } from "vitest";
import { monthKey, yearFigures } from "./yearReport";

const months = (totals: Record<number, number>) =>
  Array.from({ length: 12 }, (_, i) => ({ month: i + 1, label: `M${i + 1}`, total: totals[i + 1] ?? 0, categories: [] }));

describe("monthKey", () => {
  it("pads the month", () => {
    expect(monthKey(2026, 3)).toBe("2026-03");
  });
});

describe("yearFigures", () => {
  it("averages over months with spending only", () => {
    expect(yearFigures(2026, months({ 1: 100, 4: 300 }), "2026-12").average).toBe(200);
  });

  it("does not call the month in progress the lowest", () => {
    const { lowest, highest } = yearFigures(2026, months({ 10: 500, 11: 400, 12: 20 }), "2026-12");
    expect(lowest?.month).toBe(11);
    expect(highest?.month).toBe(10);
  });

  it("has no lowest month until two are finished", () => {
    expect(yearFigures(2026, months({ 11: 400, 12: 20 }), "2026-12").lowest).toBeNull();
  });

  it("handles a year without spending", () => {
    expect(yearFigures(2026, months({}), "2026-12")).toEqual({ activeMonths: [], average: 0, highest: null, lowest: null });
  });
});
