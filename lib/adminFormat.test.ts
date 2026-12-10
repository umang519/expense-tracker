import { describe, expect, it } from "vitest";
import { formatAdminTime, formatChartDay, groupByAdminDay } from "./adminFormat";

describe("formatChartDay", () => {
  it("formats the bucket's own calendar day regardless of server time zone", () => {
    expect(formatChartDay("2026-12-09")).toMatch(/9.*Dec/);
    expect(formatChartDay("2026-12-09", { weekday: true })).toMatch(/Wed.*9.*Dec/);
  });

  it("rejects a malformed day instead of printing 'Invalid Date'", () => {
    expect(() => formatChartDay("not-a-date")).toThrow(RangeError);
  });
});

describe("formatAdminTime", () => {
  it("shows IST wall-clock time and falls back for a missing value", () => {
    // 09:57 UTC = 15:27 IST
    expect(formatAdminTime("2026-12-02T09:57:00.000Z")).toMatch(/0?3:27/);
    expect(formatAdminTime(null, "never")).toBe("never");
  });
});

describe("groupByAdminDay", () => {
  it("groups by IST day, so late-evening UTC rows land on the next IST day", () => {
    const rows = [
      { id: "a", createdAt: "2026-12-02T20:00:00.000Z" }, // 3 Dec 01:30 IST
      { id: "b", createdAt: "2026-12-02T19:00:00.000Z" }, // 3 Dec 00:30 IST
      { id: "c", createdAt: "2026-12-02T10:00:00.000Z" }, // 2 Dec 15:30 IST
    ];
    const groups = groupByAdminDay(rows);
    expect(groups.map((g) => g.rows.map((r) => r.id))).toEqual([["a", "b"], ["c"]]);
    expect(groups[0].day).toMatch(/3 Dec 2026/);
    expect(groups[1].day).toMatch(/2 Dec 2026/);
  });

  it("returns no groups for no rows", () => {
    expect(groupByAdminDay([])).toEqual([]);
  });
});
