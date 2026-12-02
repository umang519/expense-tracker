import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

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
});

afterAll(async () => {
  await stopTestDb();
});

beforeEach(async () => {
  revalidateTag.mockClear();
  cookie = `token=${await signJWT({ sub: userId, email: "u@test.dev", role: "user" }, 3600)}`;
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

describe("subcategories", () => {
  let categoriesRoute: typeof import("@/app/api/categories/route");
  let Expense: typeof import("@/models/Expense").default;

  beforeAll(async () => {
    categoriesRoute = await import("@/app/api/categories/route");
    Expense = (await import("@/models/Expense")).default;
  });

  function post(body: unknown) {
    return categoriesRoute.POST(
      new NextRequest("http://localhost/api/categories", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      })
    );
  }

  function del(id: string) {
    return categoryIdRoute.DELETE(
      new NextRequest(`http://localhost/api/categories/${id}`, { method: "DELETE", headers: { cookie } }),
      { params: Promise.resolve({ id }) }
    );
  }

  it("creates a subcategory under the user's own group", async () => {
    const group = await Category.create({ userId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const res = await post({ name: "Food Delivery", color: "#EF4444", parentId: String(group._id) });
    expect(res.status).toBe(201);
    const { category } = await res.json();
    expect(category.parentId).toBe(String(group._id));
  });

  it("rejects another user's group as parent", async () => {
    const theirs = await Category.create({ userId: otherUserId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const res = await post({ name: "Sneaky", color: "#EF4444", parentId: String(theirs._id) });
    expect(res.status).toBe(400);
    expect(await Category.countDocuments({ userId })).toBe(0);
  });

  it("rejects a subcategory as parent (max depth 2) and an archived group", async () => {
    const group = await Category.create({ userId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const sub = await Category.create({ userId, name: "Delivery", color: "#EF4444", sortOrder: 0, parentId: group._id });
    const archived = await Category.create({ userId, name: "Old", color: "#EF4444", sortOrder: 1, isArchived: true });
    expect((await post({ name: "Deep", color: "#EF4444", parentId: String(sub._id) })).status).toBe(400);
    expect((await post({ name: "Hidden", color: "#EF4444", parentId: String(archived._id) })).status).toBe(400);
  });

  it("won't move a group that has subcategories under another group", async () => {
    const a = await Category.create({ userId, name: "A", color: "#EF4444", sortOrder: 0 });
    const b = await Category.create({ userId, name: "B", color: "#EF4444", sortOrder: 1 });
    await Category.create({ userId, name: "A1", color: "#EF4444", sortOrder: 0, parentId: a._id });
    const res = await patch(String(a._id), { parentId: String(b._id) });
    expect(res.status).toBe(400);
    expect((await Category.findById(a._id).lean())?.parentId).toBeUndefined();
  });

  it("archives (never hard-deletes) a group whose subcategories hold the expenses", async () => {
    const group = await Category.create({ userId, name: "Food", color: "#EF4444", sortOrder: 0 });
    const sub = await Category.create({ userId, name: "Delivery", color: "#EF4444", sortOrder: 0, parentId: group._id });
    await Expense.create({ userId, date: new Date(), categoryId: sub._id, amount: 100 });

    const res = await del(String(group._id));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ archived: true });
    expect(await Category.findById(group._id).lean()).toMatchObject({ isArchived: true });
    // The subcategory keeps its own flag — restoring the group brings it back.
    expect(await Category.findById(sub._id).lean()).toMatchObject({ isArchived: false });
  });

  it("still hard-deletes an unused category with no subcategories", async () => {
    const lonely = await Category.create({ userId, name: "Unused", color: "#EF4444", sortOrder: 0 });
    const res = await del(String(lonely._id));
    expect(await res.json()).toMatchObject({ deleted: true });
    expect(await Category.findById(lonely._id)).toBeNull();
  });
});
