import type { Category } from "@/lib/types";

export interface CategoryGroupNode {
  group: Category;
  children: Category[];
}

/**
 * Groups a flat category list into top-level groups with their subcategories,
 * each level in sortOrder. A subcategory whose parent is missing (shouldn't
 * happen, but e.g. a stale cache) is shown as a group of its own rather than
 * silently disappearing.
 */
export function buildCategoryTree(categories: Category[]): CategoryGroupNode[] {
  const ids = new Set(categories.map((c) => c._id));
  const isGroup = (c: Category) => !c.parentId || !ids.has(c.parentId);
  const bySort = (a: Category, b: Category) => a.sortOrder - b.sortOrder;

  const childrenOf = new Map<string, Category[]>();
  for (const c of categories) {
    if (isGroup(c)) continue;
    const list = childrenOf.get(c.parentId!) ?? [];
    list.push(c);
    childrenOf.set(c.parentId!, list);
  }

  return categories
    .filter(isGroup)
    .sort(bySort)
    .map((group) => ({ group, children: (childrenOf.get(group._id) ?? []).sort(bySort) }));
}

// True once any category has a subcategory. Users still on the original flat
// set get exactly the UI they had before.
export function hasSubcategories(categories: Category[]): boolean {
  const ids = new Set(categories.map((c) => c._id));
  return categories.some((c) => !!c.parentId && ids.has(c.parentId));
}

// The category itself plus, for a group, all its subcategories — what "filter
// by this category" should match.
export function categoryWithChildrenIds(categories: Category[], id: string): Set<string> {
  const result = new Set([id]);
  for (const c of categories) {
    if (c.parentId === id) result.add(c._id);
  }
  return result;
}

// "Most used first" only kicks in once there's enough history to mean
// something; before that the catalog order (core categories first) is better.
export const USAGE_SORT_MIN_EXPENSES = 10;

export function totalUsage(categories: Category[]): number {
  return categories.reduce((n, c) => n + (c.usageCount ?? 0), 0);
}

export function groupUsage(node: CategoryGroupNode): number {
  return (node.group.usageCount ?? 0) + node.children.reduce((n, c) => n + (c.usageCount ?? 0), 0);
}

/**
 * Orders groups (and the subcategories inside each) by usage, most used first
 * and never used last. Ties keep their existing order, so with no usage this
 * returns the tree unchanged.
 */
export function sortTreeByUsage(tree: CategoryGroupNode[]): CategoryGroupNode[] {
  const byUsage = (a: Category, b: Category) => (b.usageCount ?? 0) - (a.usageCount ?? 0);
  return tree
    .map((node) => ({ group: node.group, children: [...node.children].sort(byUsage) }))
    .sort((a, b) => groupUsage(b) - groupUsage(a));
}

// Case-insensitive "contains" match used by the category search boxes.
export function matchesQuery(name: string, query: string): boolean {
  return name.toLowerCase().includes(query.trim().toLowerCase());
}

/**
 * Filters a tree to a search query: a group whose own name matches keeps all
 * its subcategories, otherwise only the matching subcategories are kept, and
 * groups with no match at all are dropped.
 */
export function filterTree(tree: CategoryGroupNode[], query: string): CategoryGroupNode[] {
  if (!query.trim()) return tree;
  return tree.flatMap((node) => {
    if (matchesQuery(node.group.name, query)) return [node];
    const children = node.children.filter((c) => matchesQuery(c.name, query));
    return children.length > 0 ? [{ group: node.group, children }] : [];
  });
}

// A–Z at both levels.
export function sortTreeAlphabetically(tree: CategoryGroupNode[]): CategoryGroupNode[] {
  const byName = (a: Category, b: Category) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  return tree
    .map((node) => ({ group: node.group, children: [...node.children].sort(byName) }))
    .sort((a, b) => byName(a.group, b.group));
}
