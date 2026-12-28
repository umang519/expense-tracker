import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { clearTestDb, startTestDb, stopTestDb, createTestUser } from "./dbHelper";

// unstable_cache is a passthrough here; revalidateTag is a spy so we can assert
// that category edits expire the per-user summary cache.
const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({
  unstable_cache:
    <T extends (...args: never[]) => unknown>(fn: T) =>
    (...args: Parameters<T>) =>
      fn(...args),
  revalidateTag: (...args: unknown[]) => revalidateTag(...args),
}));

let categoryIdRoute: typeof import("@/app/api/categories/[id]/route");
let signJWT: typeof import("@/lib/auth").signJWT;
let summaryCacheTag: typeof import("@/lib/data/summary").summaryCacheTag;
let Category: typeof import("@/models/Category").default;
let Expense: typeof import("@/models/Expense").default;
let RecurringExpense: typeof import("@/models/RecurringExpense").default;
let generateRoute: typeof import("@/app/api/recurring/generate/route");
let getExpensesForMonth: typeof import("@/lib/data/expenses").getExpensesForMonth;

const userId = new Types.ObjectId().toString();
const otherUserId = new Types.ObjectId().toString();
let cookie = "";

beforeAll(async () => {
  await startTestDb();
  const { connectDB } = await import("@/lib/db");
  await connectDB();
  categoryIdRoute = await import("@/app/api/categories/[id]/route");
  signJWT = (await import("@/lib/auth")).signJWT;
  summaryCacheTag = (await import("@/lib/data/summary")).summaryCacheTag;
  Category = (await import("@/models/Category")).default;
  Expense = (await import("@/models/Expense")).default;
  RecurringExpense = (await import("@/models/RecurringExpense")).default;
  generateRoute = await import("@/app/api/recurring/generate/route");
  getExpensesForMonth = (await import("@/lib/data/expenses")).getExpensesForMonth;
});

afterAll(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  revalidateTag.mockClear();
  cookie = `token=${await signJWT({ sub: userId, email: "u@test.dev", role: "user" }, 3600)}`;
  await createTestUser(userId);
});

afterEach(async () => {
  await clearTestDb();
});

function patch(id: string, body: unknown) {
  return categoryIdRoute.PATCH(
    new NextRequest(`http://localhost/api/categories/${id}`, {
      method: "PATCH",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) }
  );
}

describe("PATCH /api/categories/[id]", () => {
  it("expires the user's summary cache on rename", async () => {
    const cat = await Category.create({ userId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const res = await patch(String(cat._id), { name: "Groceries" });
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith(summaryCacheTag(userId), { expire: 0 });
  });

  it("expires the user's summary cache on recolor", async () => {
    const cat = await Category.create({ userId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const res = await patch(String(cat._id), { color: "#3B82F6" });
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith(summaryCacheTag(userId), { expire: 0 });
  });

  it("doesn't touch any cache when the category isn't the user's", async () => {
    const theirs = await Category.create({ userId: otherUserId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const res = await patch(String(theirs._id), { name: "Hacked" });
    expect(res.status).toBe(404);
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/categories/[id]", () => {
  const createCategory = (owner = userId) =>
    Category.create({ userId: owner, name: "Rent", color: "#EF4444", sortOrder: 0 });

  const createRecurring = (categoryId: unknown, overrides = {}) =>
    RecurringExpense.create({
      userId,
      categoryId,
      amount: 15000,
      frequency: "monthly",
      startDate: new Date("2026-01-05T00:00:00.000Z"),
      endDate: new Date("2026-01-31T00:00:00.000Z"),
      ...overrides,
    });

  function remove(id: string) {
    return categoryIdRoute.DELETE(
      new NextRequest(`http://localhost/api/categories/${id}`, { method: "DELETE", headers: { cookie } }),
      { params: Promise.resolve({ id }) }
    );
  }

  it("deletes a category nothing uses", async () => {
    const cat = await createCategory();
    const res = await remove(String(cat._id));
    expect(await res.json()).toEqual({ deleted: true });
    expect(await Category.findById(cat._id)).toBeNull();
  });

  it("archives a category that has expenses", async () => {
    const cat = await createCategory();
    await Expense.create({ userId, categoryId: cat._id, amount: 100, date: new Date("2026-01-05T00:00:00.000Z") });
    const res = await remove(String(cat._id));
    expect((await res.json()).archived).toBe(true);
    expect((await Category.findById(cat._id))?.isArchived).toBe(true);
  });

  it("archives a category only a recurring expense uses, so the month still loads once it's logged", async () => {
    const cat = await createCategory();
    await createRecurring(cat._id);

    const res = await remove(String(cat._id));
    expect((await res.json()).archived).toBe(true);

    const generated = await generateRoute.POST(
      new NextRequest("http://localhost/api/recurring/generate", { method: "POST", headers: { cookie } })
    );
    expect((await generated.json()).generated).toBe(1);
    const expenses = await getExpensesForMonth(userId, "2026-01");
    expect(expenses.map((e) => e.categoryId.name)).toEqual(["Rent"]);
  });

  it("archives it when the recurring expense is paused, since it can be resumed", async () => {
    const cat = await createCategory();
    await createRecurring(cat._id, { isActive: false });
    const res = await remove(String(cat._id));
    expect((await res.json()).archived).toBe(true);
  });

  it("leaves another user's category alone", async () => {
    const theirs = await createCategory(otherUserId);
    const res = await remove(String(theirs._id));
    expect(res.status).toBe(404);
    expect(await Category.findById(theirs._id)).not.toBeNull();
  });
});
