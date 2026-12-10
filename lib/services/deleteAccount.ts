import mongoose, { Types, type ClientSession } from "mongoose";
import { connectDB } from "@/lib/db";
import { deleteCloudinaryAsset } from "@/lib/cloudinary";
import { writeAuditEntry, type AuditEntryInput } from "@/lib/data/adminAudit";
import User from "@/models/User";
import Expense from "@/models/Expense";
import Category from "@/models/Category";
import Transaction from "@/models/Transaction";
import Budget from "@/models/Budget";
import RecurringExpense from "@/models/RecurringExpense";
import PushSubscription from "@/models/PushSubscription";
import RefreshToken from "@/models/RefreshToken";

// The ONE place that knows everything an account owns. Used by self-delete
// (DELETE /api/auth/me), admin delete and the unverified-account cleanup, so a
// collection added later only needs adding here.
const OWNED_COLLECTIONS = [
  Expense, Category, Transaction, Budget, RecurringExpense, PushSubscription, RefreshToken,
] as const;

async function deleteOwnedData(userId: Types.ObjectId, session: ClientSession): Promise<void> {
  // Sequential on purpose: a transaction's session can't run operations in parallel.
  for (const model of OWNED_COLLECTIONS) {
    await (model as mongoose.Model<unknown>).deleteMany({ userId }, { session });
  }
}

export interface DeleteAccountOptions {
  /** Written in the same transaction when an admin or the system deletes. */
  audit?: AuditEntryInput;
}

/**
 * Permanently deletes a user and everything they own, in one transaction:
 * either the whole account is gone or nothing changed. The avatar is removed
 * from Cloudinary after commit (best effort — it can't be rolled back).
 * Returns false if the user didn't exist.
 */
export async function deleteAccount(userId: string, options: DeleteAccountOptions = {}): Promise<boolean> {
  await connectDB();
  const id = new Types.ObjectId(userId);
  const session = await mongoose.startSession();
  let avatarPublicId: string | undefined;

  try {
    const deleted = await session.withTransaction(async () => {
      const user = await User.findByIdAndDelete(id, { session }).select("avatarPublicId").lean();
      if (!user) return false;
      avatarPublicId = user.avatarPublicId;
      await deleteOwnedData(id, session);
      if (options.audit) await writeAuditEntry(options.audit, session);
      return true;
    });
    if (deleted && avatarPublicId) await deleteCloudinaryAsset(avatarPublicId);
    return deleted;
  } finally {
    await session.endSession();
  }
}

/** "ab***@gmail.com" — enough to recognise an account in the audit log
 *  without keeping a deleted user's full email address. */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 2)}***@${domain}`;
}
