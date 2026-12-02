import { describe, expect, it } from "vitest";
import { CATEGORY_CATALOG, normalizeCategoryName } from "./categoryCatalog";
import {
  buildCategoryTree,
  categoryWithChildrenIds,
  filterTree,
  hasSubcategories,
  sortTreeAlphabetically,
  sortTreeByUsage,
  totalUsage,
  USAGE_SORT_MIN_EXPENSES,
} from "./categoryTree";
import type { Category } from "./types";

describe("CATEGORY_CATALOG integrity", () => {
  const groupKeys = CATEGORY_CATALOG.map((g) => g.key);
  const subKeys = CATEGORY_CATALOG.flatMap((g) => g.subcategories.map((s) => s.key));

  it("has unique template keys across groups and subcategories", () => {
    const all = [...groupKeys, ...subKeys];
    expect(new Set(all).size).toBe(all.length);
  });

  it("namespaces every subcategory key under its group key", () => {
    for (const g of CATEGORY_CATALOG) {
      for (const s of g.subcategories) expect(s.key.startsWith(`${g.key}.`)).toBe(true);
    }
  });

  it("has unique names, so seeding never skips one of its own entries", () => {
    const names = CATEGORY_CATALOG.flatMap((g) => [g.name, ...g.subcategories.map((s) => s.name)]).map(
      normalizeCategoryName
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it("never lets two groups claim the same alias", () => {
    const aliases = CATEGORY_CATALOG.flatMap((g) => [...new Set([g.name, ...g.aliases].map(normalizeCategoryName))]);
    expect(new Set(aliases).size).toBe(aliases.length);
  });

  it("maps every legacy default category onto a group", () => {
    for (const legacy of ["Food", "Travel", "Investments", "Extras"]) {
      const match = CATEGORY_CATALOG.filter((g) =>
        g.aliases.map(normalizeCategoryName).includes(normalizeCategoryName(legacy))
      );
      expect(match).toHaveLength(1);
    }
  });

  it("uses valid colors and fits validation limits", () => {
    for (const g of CATEGORY_CATALOG) {
      expect(g.color).toMatch(/^#[0-9A-F]{6}$/i);
      for (const name of [g.name, ...g.subcategories.map((s) => s.name)]) {
        expect(name.length).toBeLessThanOrEqual(50);
      }
    }
  });
});

describe("categoryTree", () => {
  const cat = (id: string, sortOrder: number, parentId?: string | null): Category => ({
    _id: id,
    name: id,
    color: "#000000",
    sortOrder,
    isArchived: false,
    parentId,
  });

  it("nests subcategories under their group, each level in sortOrder", () => {
    const tree = buildCategoryTree([cat("b", 1), cat("a", 0), cat("a2", 1, "a"), cat("a1", 0, "a")]);
    expect(tree.map((n) => n.group._id)).toEqual(["a", "b"]);
    expect(tree[0].children.map((c) => c._id)).toEqual(["a1", "a2"]);
  });

  it("treats a subcategory with a missing parent as a group instead of hiding it", () => {
    const tree = buildCategoryTree([cat("orphan", 0, "gone")]);
    expect(tree.map((n) => n.group._id)).toEqual(["orphan"]);
  });

  it("keeps a flat list flat (legacy users)", () => {
    const flat = [cat("Food", 0), cat("Travel", 1)];
    expect(hasSubcategories(flat)).toBe(false);
    expect(buildCategoryTree(flat).every((n) => n.children.length === 0)).toBe(true);
  });

  it("expands a group filter to its subcategories", () => {
    const cats = [cat("a", 0), cat("a1", 0, "a"), cat("b", 1)];
    expect([...categoryWithChildrenIds(cats, "a")].sort()).toEqual(["a", "a1"]);
    expect([...categoryWithChildrenIds(cats, "a1")]).toEqual(["a1"]);
  });
});

describe("categoryTree ordering and search", () => {
  const cat = (id: string, sortOrder: number, usageCount: number, parentId?: string): Category => ({
    _id: id,
    name: id,
    color: "#000000",
    sortOrder,
    isArchived: false,
    parentId,
    usageCount,
  });

  const cats = [
    cat("Food", 0, 1),
    cat("Delivery", 0, 2, "Food"),
    cat("Cafes", 1, 9, "Food"),
    cat("Bills", 1, 0),
    cat("Rent", 2, 5),
    cat("Zoo", 3, 0),
  ];

  it("puts the most used group first (group + its subs) and never-used last, keeping ties in order", () => {
    const sorted = sortTreeByUsage(buildCategoryTree(cats));
    expect(sorted.map((n) => n.group._id)).toEqual(["Food", "Rent", "Bills", "Zoo"]);
    expect(sorted[0].children.map((c) => c._id)).toEqual(["Cafes", "Delivery"]);
  });

  it("leaves the order untouched when nothing has been used", () => {
    const unused = cats.map((c) => ({ ...c, usageCount: 0 }));
    const tree = buildCategoryTree(unused);
    expect(sortTreeByUsage(tree).map((n) => n.group._id)).toEqual(tree.map((n) => n.group._id));
  });

  it("sums usage for the threshold", () => {
    expect(totalUsage(cats)).toBe(17);
    expect(USAGE_SORT_MIN_EXPENSES).toBe(10);
  });

  it("sorts A–Z at both levels", () => {
    const sorted = sortTreeAlphabetically(buildCategoryTree(cats));
    expect(sorted.map((n) => n.group._id)).toEqual(["Bills", "Food", "Rent", "Zoo"]);
    expect(sorted[1].children.map((c) => c._id)).toEqual(["Cafes", "Delivery"]);
  });

  it("filters to matching subcategories, or a whole group when its own name matches", () => {
    const tree = buildCategoryTree(cats);
    expect(filterTree(tree, "deliv").map((n) => [n.group._id, n.children.map((c) => c._id)])).toEqual([
      ["Food", ["Delivery"]],
    ]);
    expect(filterTree(tree, "FOOD")[0].children).toHaveLength(2);
    expect(filterTree(tree, "nothing")).toEqual([]);
    expect(filterTree(tree, "  ")).toBe(tree);
  });
});
