import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { clearTestDb, createTestUser, startTestDb, stopTestDb } from "./dbHelper";

vi.mock("next/cache", () => ({
  unstable_cache:
    <T extends (...args: never[]) => unknown>(fn: T) =>
    (...args: Parameters<T>) =>
      fn(...args),
  revalidateTag: vi.fn(),
}));

let expensesRoute: typeof import("@/app/api/expenses/route");
let signJWT: typeof import("@/lib/auth").signJWT;
let Category: typeof import("@/models/Category").default;
let Expense: typeof import("@/models/Expense").default;

const CLIENT_ID = "1767000000000-abc123xyz";

beforeAll(async () => {
  await startTestDb();
  await (await import("@/lib/db")).connectDB();
  expensesRoute = await import("@/app/api/expenses/route");
  signJWT = (await import("@/lib/auth")).signJWT;
  Category = (await import("@/models/Category")).default;
  Expense = (await import("@/models/Expense")).default;
  await Expense.init(); // the unique index is built in the background
});

afterAll(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  await clearTestDb();
});

/** A signed-in user with one category, and a way to add a ₹25 expense to it. */
async function makeUser() {
  const userId = new Types.ObjectId().toString();
  await createTestUser(userId);
  const cookie = `token=${await signJWT({ sub: userId, email: `${userId}@test.dev`, role: "user" }, 3600)}`;
  const category = await Category.create({ userId, name: "Food", color: "#F97316", sortOrder: 0 });
  const add = (extra: Record<string, unknown> = {}) =>
    expensesRoute.POST(
      new NextRequest("http://localhost/api/expenses", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ date: "2026-12-30", categoryId: String(category._id), amount: 25, ...extra }),
      })
    );
  return { userId, category, add };
}

describe("POST /api/expenses — an offline expense sent more than once (B22)", () => {
  it("is saved once, and the repeat gets the same expense back", async () => {
    const { add } = await makeUser();
    const first = await add({ clientId: CLIENT_ID });
    const repeat = await add({ clientId: CLIENT_ID });
    expect([first.status, repeat.status]).toEqual([201, 200]);

    const [a, b] = [(await first.json()).expense, (await repeat.json()).expense];
    expect(b._id).toBe(a._id);
    expect(b.categoryId.name).toBe("Food");
    expect(await Expense.countDocuments()).toBe(1);
  });

  it("is saved once when two tabs send it at the same moment", async () => {
    const { add } = await makeUser();
    const statuses = (await Promise.all(Array.from({ length: 5 }, () => add({ clientId: CLIENT_ID })))).map((r) => r.status);
    expect(statuses.sort()).toEqual([200, 200, 200, 200, 201]);
    expect(await Expense.countDocuments()).toBe(1);
  });

  it("the repeat still succeeds after its category was archived, so it can leave the phone", async () => {
    const { add, category } = await makeUser();
    await add({ clientId: CLIENT_ID });
    await Category.updateOne({ _id: category._id }, { isArchived: true });
    expect((await add({ clientId: CLIENT_ID })).status).toBe(200);
  });

  it("the same id from another user is a different expense", async () => {
    const [one, two] = [await makeUser(), await makeUser()];
    await one.add({ clientId: CLIENT_ID });
    expect((await two.add({ clientId: CLIENT_ID })).status).toBe(201);
    expect(await Expense.countDocuments({ userId: two.userId })).toBe(1);
  });

  it("two equal expenses that were really added twice are both kept", async () => {
    const { add } = await makeUser();
    await add();
    await add();
    await add({ clientId: "a" });
    await add({ clientId: "b" });
    expect(await Expense.countDocuments()).toBe(4);
  });

  it("rejects an id that isn't short text", async () => {
    const { add } = await makeUser();
    for (const clientId of ["", "x".repeat(101), { $ne: null }]) expect((await add({ clientId })).status).toBe(400);
  });
});
