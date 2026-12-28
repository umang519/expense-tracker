import { describe, expect, it } from "vitest";
import { describeRepeat, monthOutlook, recurringRows } from "./recurringOverview";
import type { RecurringEntry } from "./types";

const iso = (ymd: string) => `${ymd}T00:00:00.000Z`;

function entry(overrides: Partial<RecurringEntry> = {}): RecurringEntry {
  return {
    _id: "r1",
    categoryId: { _id: "c1", name: "Rent", color: "#EF4444" },
    amount: 1000,
    frequency: "monthly",
    startDate: iso("2026-01-05"),
    endDate: null,
    lastGeneratedDate: null,
    isActive: true,
    ...overrides,
  };
}

function nextDay(overrides: Partial<RecurringEntry>, today: string) {
  return recurringRows([entry(overrides)], today)[0].nextDate?.toISOString().slice(0, 10) ?? null;
}

describe("recurringRows", () => {
  it("finds the next date after today for each schedule", () => {
    // 28 Dec 2026 is a Monday.
    expect(nextDay({}, "2026-12-28")).toBe("2027-01-05");
    expect(nextDay({}, "2027-01-05")).toBe("2027-02-05");
    expect(nextDay({ frequency: "weekly", startDate: iso("2026-12-01") }, "2026-12-28")).toBe("2026-12-29");
    expect(nextDay({ frequency: "weekdays" }, "2027-01-01")).toBe("2027-01-04");
  });

  it("uses the last day of shorter months, then returns to the original day", () => {
    const start = { startDate: iso("2026-01-31") };
    expect(nextDay(start, "2026-01-31")).toBe("2026-02-28");
    expect(nextDay(start, "2026-02-28")).toBe("2026-03-31");
  });

  it("handles a start date that is still far off", () => {
    expect(nextDay({ startDate: iso("2027-06-10") }, "2026-12-28")).toBe("2027-06-10");
    // Starts on a Saturday, so the first weekday is the Monday after.
    expect(nextDay({ frequency: "weekdays", startDate: iso("2027-06-12") }, "2026-12-28")).toBe("2027-06-14");
  });

  it("marks an entry ended when no date is left before its end date", () => {
    const [row] = recurringRows([entry({ endDate: iso("2027-01-04"), isActive: false })], "2026-12-28");
    expect(row).toMatchObject({ status: "ended", nextDate: null, missed: 0 });
  });

  it("counts what resuming a paused entry would log", () => {
    const paused = entry({ isActive: false, lastGeneratedDate: iso("2026-10-05") });
    expect(recurringRows([paused], "2026-12-28")[0]).toMatchObject({ status: "paused", missed: 2 });
  });

  it("sorts by next date with ended entries last", () => {
    const rows = recurringRows(
      [
        entry({ _id: "ended", endDate: iso("2026-02-01") }),
        entry({ _id: "later", startDate: iso("2026-01-20") }),
        entry({ _id: "soon" }),
      ],
      "2026-12-28"
    );
    expect(rows.map((row) => row.entry._id)).toEqual(["soon", "later", "ended"]);
  });
});

describe("monthOutlook", () => {
  it("adds up the whole month and what is left of it", () => {
    const entries = [
      entry(),
      // Tuesdays in December 2026: 1, 8, 15, 22, 29.
      entry({ frequency: "weekly", startDate: iso("2026-11-03"), amount: 100 }),
    ];
    expect(monthOutlook(entries, "2026-12-28")).toEqual({ total: 1500, upcoming: 100 });
  });

  it("includes the first and last day of the month", () => {
    const first = entry({ startDate: iso("2026-01-01") });
    const last = entry({ startDate: iso("2026-01-31") });
    expect(monthOutlook([first, last], "2026-12-01")).toEqual({ total: 2000, upcoming: 1000 });
  });

  it("leaves out paused entries and dates past the end date", () => {
    const entries = [entry({ isActive: false }), entry({ endDate: iso("2026-12-04") })];
    expect(monthOutlook(entries, "2026-12-28")).toEqual({ total: 0, upcoming: 0 });
  });
});

describe("describeRepeat", () => {
  it("names the day the start date sets", () => {
    expect(describeRepeat("monthly", "2026-12-03")).toBe("On the 3rd of every month");
    expect(describeRepeat("monthly", "2026-12-12")).toBe("On the 12th of every month");
    expect(describeRepeat("monthly", "2026-12-31")).toBe("On the 31st of every month, or the last day of shorter months");
    expect(describeRepeat("weekly", "2026-12-28")).toBe("Every Monday");
    expect(describeRepeat("monthly", "")).toBe("The start date sets the day");
  });
});
