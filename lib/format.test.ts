import { afterEach, describe, expect, it, vi } from "vitest";
import { adjacentMonths, currencySymbol, currentMonth, formatAmount, monthLabel } from "./format";

describe("formatAmount", () => {
  it("formats INR by default with no fraction digits", () => {
    expect(formatAmount(1234)).toBe("₹1,234");
  });

  it("formats a different currency code when passed", () => {
    expect(formatAmount(1234, "USD")).toContain("1,234");
  });

  it("formats zero", () => {
    expect(formatAmount(0)).toBe("₹0");
  });
});

describe("currencySymbol", () => {
  it("defaults to the rupee sign", () => {
    expect(currencySymbol()).toBe("₹");
  });

  it("returns the symbol for the given currency", () => {
    expect(currencySymbol("USD")).toBe("$");
    expect(currencySymbol("EUR")).toBe("€");
  });

  it("falls back to the code where there's no symbol", () => {
    expect(currencySymbol("AED")).toBe("AED");
  });
});

describe("monthLabel", () => {
  it("renders a full month name and year", () => {
    expect(monthLabel("2026-01")).toBe("January 2026");
  });

  it("handles December", () => {
    expect(monthLabel("2025-12")).toBe("December 2025");
  });
});

describe("adjacentMonths", () => {
  it("computes prev/next within a year", () => {
    expect(adjacentMonths("2026-06")).toEqual({ prev: "2026-05", next: "2026-07" });
  });

  it("rolls over from January to previous December", () => {
    expect(adjacentMonths("2026-01").prev).toBe("2025-12");
  });

  it("rolls over from December to next January", () => {
    expect(adjacentMonths("2025-12").next).toBe("2026-01");
  });
});

describe("currentMonth", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // The server runs in UTC, 5h30m behind India: between midnight and 5:30 am
  // IST on the 1st, its own clock is still in the previous month.
  it.each([
    ["2026-12-31T18:29:59Z", "2026-12"],
    ["2026-12-31T18:30:00Z", "2027-01"],
  ])("follows the Indian calendar at %s", (now, expected) => {
    vi.useFakeTimers({ now: new Date(now) });
    expect(currentMonth()).toBe(expected);
  });
});
