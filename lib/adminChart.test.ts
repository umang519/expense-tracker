import { describe, expect, it } from "vitest";
import { chartAxis } from "./adminChart";

describe("chartAxis", () => {
  it("keeps a minimum axis of 4 so one or two signups don't fill the plot", () => {
    expect(chartAxis(0).max).toBe(4);
    expect(chartAxis(1).max).toBe(4);
    expect(chartAxis(4).max).toBe(4);
  });

  it("rounds small maxima up to the next even number", () => {
    expect(chartAxis(5).max).toBe(6);
    expect(chartAxis(7).max).toBe(8);
    expect(chartAxis(10).max).toBe(10);
  });

  it("rounds larger maxima up to a round number", () => {
    expect(chartAxis(11).max).toBe(12);
    expect(chartAxis(13).max).toBe(16);
    expect(chartAxis(17).max).toBe(20);
    expect(chartAxis(21).max).toBe(30);
    expect(chartAxis(99).max).toBe(100);
    expect(chartAxis(101).max).toBe(120);
  });

  it("never returns an axis below the data and always has whole-number ticks", () => {
    for (let value = 0; value <= 2000; value += 1) {
      const { max, ticks } = chartAxis(value);
      expect(max).toBeGreaterThanOrEqual(value);
      expect(ticks).toEqual([0, max / 2, max]);
      expect(Number.isInteger(ticks[1])).toBe(true);
    }
  });

  it("rejects negative and non-finite input instead of drawing a broken chart", () => {
    expect(() => chartAxis(-1)).toThrow(RangeError);
    expect(() => chartAxis(Number.NaN)).toThrow(RangeError);
    expect(() => chartAxis(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
