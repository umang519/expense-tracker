import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

vi.mock("next/cache", () => ({
  unstable_cache:
    <T extends (...args: never[]) => unknown>(fn: T) =>
    (...args: Parameters<T>) =>
      fn(...args),
  revalidateTag: vi.fn(),
}));

let ensureCategoryCatalog: typeof import("@/lib/categoryCatalogApply").ensureCategoryCatalog;
let catalog: typeof import("@/lib/categoryCatalog");
let summary: typeof import("@/lib/data/summary");
let User: typeof import("@/models/User").default;
let Category: typeof import("@/models/Category").default;
let Expense: typeof import("@/models/Expense").default;
let Budget: typeof import("@/models/Budget").default;
let RecurringExpense: typeof import("@/models/RecurringExpense").default;

beforeAll(async () => {
  await startTestDb();
  const { connectDB } = await import("@/lib/db");
  await connectDB();
  ({ ensureCategoryCatalog } = await import("@/lib/categoryCatalogApply"));
  catalog = await import("@/lib/categoryCatalog");
  summary = await import("@/lib/data/summary");
  User = (await import("@/models/User")).default;
  Category = (await import("@/models/Category")).default;
  Expense = (await import("@/models/Expense")).default;
  Budget = (await import("@/models/Budget")).default;
  RecurringExpense = (await import("@/models/RecurringExpense")).default;
  // Build the unique {userId, templateKey} index before any test relies on it.
  await Category.init();
});

afterAll(async () => {
  await stopTestDb();
});

afterEach(async () => {
  await clearTestDb();
});

const TOTAL_GROUPS = () => catalog.CATEGORY_CATALOG.length;
const TOTAL_SUBS = () => catalog.CATEGORY_CATALOG.reduce((n, g) => n + g.subcategories.length, 0);

async function createUser(extra: Record<string, unknown> = {}) {
  const user = await User.create({
    email: `u${new Types.ObjectId()}@test.dev`,
    passwordHash: "x",
    ...extra,
  });
  return String(user._id);
}

// The pre-catalog signup seed, exactly as app/api/auth/register used to write it.
async function createLegacyUser() {
  const userId = await createUser();
  const [food, travel, investments, extras] = await Category.insertMany([
    { userId, name: "Food", color: "#F97316", sortOrder: 0 },
    { userId, name: "Travel", color: "#3B82F6", sortOrder: 1 },
    { userId, name: "Investments", color: "#10B981", sortOrder: 2 },
    { userId, name: "Extras", color: "#8B5CF6", sortOrder: 3 },
  ]);
  return { userId, food, travel, investments, extras };
}

async function snapshotUserData(userId: string) {
  const strip = <T extends Record<string, unknown>>(docs: T[]) =>
    docs.map((d) => JSON.parse(JSON.stringify(d)));
  return {
    expenses: strip(await Expense.find({ userId }).sort({ _id: 1 }).lean()),
    budgets: strip(await Budget.find({ userId }).sort({ _id: 1 }).lean()),
    recurring: strip(await RecurringExpense.find({ userId }).sort({ _id: 1 }).lean()),
  };
}

describe("ensureCategoryCatalog — new users", () => {
  it("seeds every group and subcategory and records the catalog version", async () => {
    const userId = await createUser();
    expect(await ensureCategoryCatalog(userId)).toBe(true);

    const cats = await Category.find({ userId }).lean();
    expect(cats.filter((c) => !c.parentId)).toHaveLength(TOTAL_GROUPS());
    expect(cats.filter((c) => c.parentId)).toHaveLength(TOTAL_SUBS());

    // Every subcategory hangs off one of this user's groups.
    const groupIds = new Set(cats.filter((c) => !c.parentId).map((c) => String(c._id)));
    expect(cats.filter((c) => c.parentId).every((c) => groupIds.has(String(c.parentId)))).toBe(true);

    const user = await User.findById(userId).lean();
    expect(user?.categoryCatalogVersion).toBe(catalog.CATEGORY_CATALOG_VERSION);
    expect(user?.catalogUpgradeLockedAt).toBeUndefined();
  });

  it("is a no-op the second time", async () => {
    const userId = await createUser();
    await ensureCategoryCatalog(userId);
    expect(await ensureCategoryCatalog(userId)).toBe(false);
    expect(await Category.countDocuments({ userId })).toBe(TOTAL_GROUPS() + TOTAL_SUBS());
  });
});

describe("ensureCategoryCatalog — existing (legacy) users", () => {
  it("adopts the 4 old defaults in place without changing anything the user sees", async () => {
    const { userId, food, travel, investments, extras } = await createLegacyUser();
    const before = await Category.find({ userId }).sort({ _id: 1 }).lean();

    await ensureCategoryCatalog(userId);

    for (const old of before) {
      const now = await Category.findById(old._id).lean();
      expect(now).toMatchObject({
        name: old.name,
        color: old.color,
        sortOrder: old.sortOrder,
        isArchived: old.isArchived,
      });
      expect(now?.parentId).toBeUndefined();
    }

    const keyOf = async (id: Types.ObjectId) => (await Category.findById(id).lean())?.templateKey;
    expect(await keyOf(food._id)).toBe("food");
    expect(await keyOf(travel._id)).toBe("travel");
    expect(await keyOf(investments._id)).toBe("investments");
    expect(await keyOf(extras._id)).toBe("others");

    // No duplicate groups next to the adopted ones.
    for (const dup of ["Food & Dining", "Investments & Savings", "Others"]) {
      expect(await Category.countDocuments({ userId, name: dup })).toBe(0);
    }
    // The catalog subcategories land under the user's own "Food".
    const foodSubs = await Category.find({ userId, parentId: food._id }).lean();
    expect(foodSubs.map((c) => c.name)).toContain("Food Delivery");
    expect(foodSubs.every((c) => c.color === "#F97316")).toBe(true);

    // New groups go after the user's existing ones.
    const newGroups = await Category.find({ userId, parentId: null, _id: { $nin: before.map((c) => c._id) } }).lean();
    expect(newGroups.length).toBe(TOTAL_GROUPS() - 4);
    expect(newGroups.every((c) => c.sortOrder > 3)).toBe(true);
  });

  it("never writes an expense, budget or recurring entry and keeps summaries identical", async () => {
    const { userId, food, travel, extras } = await createLegacyUser();
    await Expense.create([
      { userId, date: new Date(Date.UTC(2026, 8, 3)), categoryId: food._id, amount: 450, note: "swiggy" },
      { userId, date: new Date(Date.UTC(2026, 8, 9)), categoryId: travel._id, amount: 1200 },
      { userId, date: new Date(Date.UTC(2026, 8, 20)), categoryId: extras._id, amount: 99 },
    ]);
    await Budget.create([
      { userId, categoryId: food._id, amount: 5000 },
      { userId, categoryId: null, amount: 20000 },
    ]);
    await RecurringExpense.create({
      userId,
      categoryId: travel._id,
      amount: 500,
      frequency: "monthly",
      startDate: new Date(Date.UTC(2026, 0, 1)),
    });

    const dataBefore = await snapshotUserData(userId);
    const monthlyBefore = await summary.fetchMonthlySummary(userId, "2026-09");
    const yearlyBefore = await summary.fetchYearlySummary(userId, 2026);

    await ensureCategoryCatalog(userId);

    expect(await snapshotUserData(userId)).toEqual(dataBefore);
    const monthlyAfter = await summary.fetchMonthlySummary(userId, "2026-09");
    expect(monthlyAfter.categories).toEqual(monthlyBefore.categories);
    expect(monthlyAfter.total).toBe(monthlyBefore.total);
    expect(monthlyAfter.overallBudget).toEqual(monthlyBefore.overallBudget);
    expect(await summary.fetchYearlySummary(userId, 2026)).toEqual(yearlyBefore);

    // For a user whose expenses all sit on top-level categories, the group
    // view shows the same rows in the same order.
    expect(monthlyAfter.groups.map((g) => [g.categoryId, g.name, g.total, g.budget])).toEqual(
      monthlyBefore.categories.map((c) => [c.categoryId, c.name, c.total, c.budget])
    );
  });

  it("leaves a custom category that matches a subcategory where it is, and skips the duplicate", async () => {
    const { userId } = await createLegacyUser();
    const rent = await Category.create({ userId, name: "rent", color: "#78716C", sortOrder: 4 });

    await ensureCategoryCatalog(userId);

    const after = await Category.findById(rent._id).lean();
    expect(after?.parentId).toBeUndefined();
    expect(after?.templateKey).toBeUndefined();
    const rents = await Category.find({ userId, name: { $regex: /^rent$/i } }).lean();
    expect(rents).toHaveLength(1);
  });

  it("adopts a custom category that matches a group name", async () => {
    const { userId } = await createLegacyUser();
    const groceries = await Category.create({ userId, name: "Groceries", color: "#000000", sortOrder: 4 });

    await ensureCategoryCatalog(userId);

    expect(await Category.countDocuments({ userId, name: "Groceries" })).toBe(1);
    const after = await Category.findById(groceries._id).lean();
    expect(after).toMatchObject({ templateKey: "groceries", color: "#000000", name: "Groceries" });
    expect(await Category.countDocuments({ userId, parentId: groceries._id })).toBeGreaterThan(0);
  });

  it("keeps an archived category archived and doesn't grow subcategories under it", async () => {
    const { userId, travel } = await createLegacyUser();
    await Category.updateOne({ _id: travel._id }, { isArchived: true });

    await ensureCategoryCatalog(userId);

    const after = await Category.findById(travel._id).lean();
    expect(after?.isArchived).toBe(true);
    expect(await Category.countDocuments({ userId, parentId: travel._id })).toBe(0);
    expect(await Category.countDocuments({ userId, name: "Travel" })).toBe(1);
  });

  it("doesn't touch another user's categories", async () => {
    const { userId } = await createLegacyUser();
    const other = await createLegacyUser();
    const otherBefore = await Category.find({ userId: other.userId }).sort({ _id: 1 }).lean();

    await ensureCategoryCatalog(userId);

    expect(await Category.find({ userId: other.userId }).sort({ _id: 1 }).lean()).toEqual(otherBefore);
  });
});

describe("ensureCategoryCatalog — concurrency and crash safety", () => {
  it("creates no duplicates when several runs race", async () => {
    const { userId } = await createLegacyUser();

    await Promise.all([1, 2, 3, 4].map(() => ensureCategoryCatalog(userId)));

    const cats = await Category.find({ userId }).lean();
    expect(cats).toHaveLength(TOTAL_GROUPS() + TOTAL_SUBS());
    const names = cats.map((c) => `${c.parentId ?? ""}|${c.name.toLowerCase()}`);
    expect(new Set(names).size).toBe(names.length);
  });

  it("backs off while another run holds a fresh lock", async () => {
    const userId = await createUser({ catalogUpgradeLockedAt: new Date() });
    expect(await ensureCategoryCatalog(userId)).toBe(false);
    expect(await Category.countDocuments({ userId })).toBe(0);
  });

  it("finishes a run that crashed halfway, without duplicating what it already wrote", async () => {
    // Simulate a crash: a stale lock, no version bump, part of the catalog written.
    const { userId, food } = await createLegacyUser();
    await Category.updateOne({ _id: food._id }, { templateKey: "food", icon: "🍔" });
    await Category.create({ userId, parentId: food._id, name: "Food Delivery", color: "#F97316", sortOrder: 0, templateKey: "food.delivery" });
    await User.updateOne({ _id: userId }, { catalogUpgradeLockedAt: new Date(Date.now() - 5 * 60_000) });

    expect(await ensureCategoryCatalog(userId)).toBe(true);

    expect(await Category.countDocuments({ userId })).toBe(TOTAL_GROUPS() + TOTAL_SUBS());
    expect(await Category.countDocuments({ userId, templateKey: "food.delivery" })).toBe(1);
  });
});

describe("getCategoriesForUser usage counts", () => {
  it("counts recent expenses per exact category, scoped to the user", async () => {
    const { getCategoriesForUser } = await import("@/lib/data/expenses");
    const { userId, food, travel } = await createLegacyUser();
    const other = await createLegacyUser();
    const now = Date.now();
    await Expense.create([
      { userId, date: new Date(now - 86_400_000), categoryId: food._id, amount: 1 },
      { userId, date: new Date(now - 2 * 86_400_000), categoryId: food._id, amount: 1 },
      // Outside the 180-day window.
      { userId, date: new Date(now - 400 * 86_400_000), categoryId: travel._id, amount: 1 },
      { userId: other.userId, date: new Date(now), categoryId: other.food._id, amount: 1 },
    ]);

    const cats = await getCategoriesForUser(userId);
    const usage = Object.fromEntries(cats.map((c) => [c.name, c.usageCount]));
    expect(usage).toEqual({ Food: 2, Travel: 0, Investments: 0, Extras: 0 });
  });
});

describe("ensureCategoryCatalog — stale schema guard", () => {
  it("refuses to run (and writes nothing) if the compiled model lacks the new fields", async () => {
    const userId = await createUser();
    const path = Category.schema.path("templateKey");
    // Simulate a dev server still holding the pre-change model.
    Category.schema.remove("templateKey");
    try {
      await expect(ensureCategoryCatalog(userId)).rejects.toThrow(/Stale Mongoose model/);
    } finally {
      Category.schema.add({ templateKey: path.options });
    }
    expect(await Category.countDocuments({ userId })).toBe(0);
  });
});
