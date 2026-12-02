import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import Category from "@/models/Category";
import User from "@/models/User";
import {
  CATEGORY_CATALOG,
  CATEGORY_CATALOG_VERSION,
  normalizeCategoryName,
} from "@/lib/categoryCatalog";

// A crashed run (e.g. serverless timeout) leaves its lock behind; after this
// long another run may take over. Every step below is idempotent, so resuming
// a half-finished run is safe.
const LOCK_STALE_MS = 60_000;

interface ExistingCategory {
  _id: Types.ObjectId;
  name: string;
  color: string;
  parentId?: Types.ObjectId | null;
  isArchived: boolean;
  sortOrder: number;
  templateKey?: string | null;
}

/**
 * Brings a user's categories up to the current catalog — used both to seed new
 * users and to upgrade existing ones (docs/CATEGORIES_PLAN.md §5, §8).
 *
 * Data-safety contract: existing categories only ever *gain* `templateKey` and
 * `icon`. Their name, color, sortOrder, parentId and isArchived are never
 * changed, and no Expense/Budget/RecurringExpense is written.
 *
 * Returns false when there was nothing to do or another run holds the lock.
 */
export async function ensureCategoryCatalog(userId: string): Promise<boolean> {
  assertCurrentSchemas();
  await connectDB();
  const uid = new Types.ObjectId(userId);
  const now = new Date();

  // Atomic claim: only one concurrent run per user gets past this.
  // `$not: { $gte }` also matches users without the field (version 1), and
  // `null` matches a missing lock.
  const claimed = await User.findOneAndUpdate(
    {
      _id: uid,
      categoryCatalogVersion: { $not: { $gte: CATEGORY_CATALOG_VERSION } },
      $or: [
        { catalogUpgradeLockedAt: null },
        { catalogUpgradeLockedAt: { $lt: new Date(now.getTime() - LOCK_STALE_MS) } },
      ],
    },
    { $set: { catalogUpgradeLockedAt: now } },
    { projection: { _id: 1 } }
  );
  if (!claimed) return false;

  try {
    await applyCategoryCatalog(uid);
  } catch (err) {
    // Release the lock so the next read can retry straight away.
    await User.updateOne({ _id: uid }, { $unset: { catalogUpgradeLockedAt: 1 } });
    throw err;
  }

  // Version is bumped last: a crash before this line means the next run redoes
  // the (idempotent) work rather than skipping it.
  await User.updateOne(
    { _id: uid },
    { $set: { categoryCatalogVersion: CATEGORY_CATALOG_VERSION }, $unset: { catalogUpgradeLockedAt: 1 } }
  );
  return true;
}

// The models use `mongoose.models.X ?? mongoose.model(...)`, so a dev server
// that was running before a schema change keeps the *old* compiled schema, and
// strict mode then silently drops parentId/templateKey/the lock fields —
// writing a flat, unprotected catalog. Fail loudly instead.
function assertCurrentSchemas(): void {
  const missing = [
    ...["parentId", "templateKey", "icon"].filter((p) => !Category.schema.path(p)).map((p) => `Category.${p}`),
    ...["categoryCatalogVersion", "catalogUpgradeLockedAt"].filter((p) => !User.schema.path(p)).map((p) => `User.${p}`),
  ];
  if (missing.length > 0) {
    throw new Error(`Stale Mongoose model (missing ${missing.join(", ")}) — restart the server.`);
  }
}

async function applyCategoryCatalog(uid: Types.ObjectId): Promise<void> {
  const existing = await Category.find({ userId: uid })
    .select("_id name color parentId isArchived sortOrder templateKey")
    .lean<ExistingCategory[]>();

  const byKey = new Map<string, ExistingCategory>();
  const usedNames = new Set<string>();
  let maxSortOrder = -1;
  for (const c of existing) {
    if (c.templateKey) byKey.set(c.templateKey, c);
    usedNames.add(normalizeCategoryName(c.name));
    if (!c.parentId) maxSortOrder = Math.max(maxSortOrder, c.sortOrder);
  }
  const adopted = new Set<string>();

  const inserts: Record<string, unknown>[] = [];

  for (const group of CATEGORY_CATALOG) {
    let groupId: Types.ObjectId;
    let groupArchived = false;
    // Subcategories take their group's color — the user's own color for an
    // adopted group.
    let groupColor = group.color;

    const already = byKey.get(group.key);
    if (already) {
      groupId = already._id;
      groupArchived = already.isArchived;
      groupColor = already.color;
    } else {
      // Adopt a matching top-level category in place instead of creating a
      // duplicate (e.g. legacy "Food" becomes the Food & Dining group, keeping
      // its own name, color, order and _id).
      const aliases = new Set([group.name, ...group.aliases].map(normalizeCategoryName));
      const match = existing.find(
        (c) =>
          !c.parentId &&
          !c.templateKey &&
          !adopted.has(String(c._id)) &&
          aliases.has(normalizeCategoryName(c.name))
      );

      if (match) {
        adopted.add(String(match._id));
        groupId = match._id;
        groupArchived = match.isArchived;
        groupColor = match.color;
        await Category.updateOne(
          { _id: match._id, userId: uid, templateKey: null },
          { $set: { templateKey: group.key, icon: group.icon } }
        );
      } else {
        groupId = new Types.ObjectId();
        inserts.push({
          _id: groupId,
          userId: uid,
          name: group.name,
          color: group.color,
          icon: group.icon,
          sortOrder: ++maxSortOrder,
          isArchived: false,
          templateKey: group.key,
        });
        usedNames.add(normalizeCategoryName(group.name));
      }
    }

    // An archived group stays as the user left it — don't grow new children
    // under it.
    if (groupArchived) continue;

    group.subcategories.forEach((sub, index) => {
      if (byKey.has(sub.key)) return;
      // Skip if the user already has a category with this name anywhere (e.g.
      // a top-level custom "Rent") — never duplicate, never move theirs.
      const name = normalizeCategoryName(sub.name);
      if (usedNames.has(name)) return;
      usedNames.add(name);
      inserts.push({
        userId: uid,
        parentId: groupId,
        name: sub.name,
        color: groupColor,
        sortOrder: index,
        isArchived: false,
        templateKey: sub.key,
      });
    });
  }

  if (inserts.length === 0) return;

  try {
    // Unordered: one duplicate (from a run that raced past a stale lock) must
    // not stop the rest from being inserted.
    await Category.insertMany(inserts, { ordered: false });
  } catch (err) {
    if (!isOnlyDuplicateKeyErrors(err)) throw err;
  }
}

function isOnlyDuplicateKeyErrors(err: unknown): boolean {
  const e = err as { code?: number; writeErrors?: { code?: number; err?: { code?: number } }[] };
  if (e.writeErrors?.length) {
    return e.writeErrors.every((w) => (w.code ?? w.err?.code) === 11000);
  }
  return e.code === 11000;
}
