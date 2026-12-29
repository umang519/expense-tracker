import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { createTestUser, startTestDb, stopTestDb } from "./dbHelper";

vi.mock("next/cache", () => ({
  unstable_cache:
    <T extends (...args: never[]) => unknown>(fn: T) =>
    (...args: Parameters<T>) =>
      fn(...args),
  revalidateTag: vi.fn(),
}));

let summary: typeof import("@/lib/data/summary");
let getExpensesForMonth: typeof import("@/lib/data/expenses").getExpensesForMonth;
let exportRoute: typeof import("@/app/api/expenses/export/route");
let cookie = "";

const userId = new Types.ObjectId().toString();
const deletedId = new Types.ObjectId();
const DELETED = { categoryId: String(deletedId), name: "Deleted category" };

// Two expenses in January 2026; the bigger one's category no longer exists.
beforeAll(async () => {
  await startTestDb();
  await (await import("@/lib/db")).connectDB();
  summary = await import("@/lib/data/summary");
  getExpensesForMonth = (await import("@/lib/data/expenses")).getExpensesForMonth;
  exportRoute = await import("@/app/api/expenses/export/route");
  const { signJWT } = await import("@/lib/auth");
  const Category = (await import("@/models/Category")).default;
  const Expense = (await import("@/models/Expense")).default;

  await createTestUser(userId);
  cookie = `token=${await signJWT({ sub: userId, email: "u@test.dev", role: "user" }, 3600)}`;
  const food = await Category.create({ userId, name: "Food", color: "#F97316", sortOrder: 0 });
  await Expense.create([
    { userId, date: new Date(Date.UTC(2026, 0, 5)), categoryId: food._id, amount: 100 },
    { userId, date: new Date(Date.UTC(2026, 0, 6)), categoryId: deletedId, amount: 300 },
  ]);
});

afterAll(async () => {
  await stopTestDb();
});

describe("an expense whose category was deleted (B20)", () => {
  it("is listed in its month under a placeholder that keeps the original id", async () => {
    const [orphan, normal] = await getExpensesForMonth(userId, "2026-01");
    expect(orphan).toMatchObject({ amount: 300, categoryId: { _id: DELETED.categoryId, name: DELETED.name } });
    expect(orphan.categoryId.color).toMatch(/^#/);
    expect(normal.categoryId.name).toBe("Food");
  });

  it("counts in the month's total and breakdown", async () => {
    const result = await summary.fetchMonthlySummary(userId, "2026-01");
    expect(result.total).toBe(400);
    expect(result.categories[0]).toMatchObject({ ...DELETED, total: 300, percentage: 75 });
  });

  it("counts in the year's totals and can be its biggest expense", async () => {
    const result = await summary.fetchYearlySummary(userId, 2026);
    expect(result.grandTotal).toBe(400);
    expect(result.categories[0]).toMatchObject({ ...DELETED, total: 300 });
    expect(result.biggestExpense).toMatchObject({ amount: 300, categoryName: DELETED.name });
  });

  it("is named in the CSV export", async () => {
    const res = await exportRoute.GET(
      new NextRequest("http://localhost/api/expenses/export?month=2026-01", { headers: { cookie } })
    );
    expect(await res.text()).toContain('"2026-01-06","Deleted category","300",""');
  });
});
