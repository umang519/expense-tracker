import { connectDB } from "@/lib/db";
import { deleteAccount, maskEmail } from "@/lib/services/deleteAccount";
import User from "@/models/User";
import Expense from "@/models/Expense";
import Transaction from "@/models/Transaction";

// Decision #5 in docs/ADMIN_USERS_PLAN.md: accounts that never verified their
// email for this long, and never recorded anything, are removed.
export const UNVERIFIED_RETENTION_DAYS = 30;
// Bounds one cron run (Vercel functions have a time limit); the rest is
// picked up by the next daily run.
export const CLEANUP_BATCH_SIZE = 100;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CleanupResult {
  deleted: number;
}

/** `$lookup` that fetches at most one owned doc — enough to know "has data". */
function hasAnyIn(collection: string, as: string) {
  return {
    $lookup: {
      from: collection,
      localField: "_id",
      foreignField: "userId",
      as,
      pipeline: [{ $limit: 1 }, { $project: { _id: 1 } }],
    },
  };
}

/**
 * Deletes unverified, non-admin accounts older than the retention window that
 * own no expenses or transactions (seeded default categories don't count).
 * The "no data" test is part of the query, so accounts that are kept never
 * fill the batch and block newer candidates. Each deletion is its own
 * transaction with a system audit row.
 */
export async function cleanupUnverifiedAccounts(now = new Date()): Promise<CleanupResult> {
  await connectDB();
  const cutoff = new Date(now.getTime() - UNVERIFIED_RETENTION_DAYS * DAY_MS);

  const candidates = await User.aggregate<{ _id: unknown; email: string }>([
    { $match: { isEmailVerified: false, role: "user", createdAt: { $lt: cutoff } } },
    { $sort: { createdAt: 1 } },
    hasAnyIn(Expense.collection.collectionName, "anyExpense"),
    hasAnyIn(Transaction.collection.collectionName, "anyTransaction"),
    { $match: { anyExpense: { $size: 0 }, anyTransaction: { $size: 0 } } },
    { $limit: CLEANUP_BATCH_SIZE },
    { $project: { email: 1 } },
  ]);

  let deleted = 0;
  for (const user of candidates) {
    const id = String(user._id);
    const ok = await deleteAccount(id, {
      audit: {
        adminId: null,
        action: "cleanup_unverified",
        targetUserId: id,
        reason: `Unverified for ${UNVERIFIED_RETENTION_DAYS}+ days: ${maskEmail(user.email)}`,
      },
    });
    if (ok) deleted++;
  }
  return { deleted };
}
