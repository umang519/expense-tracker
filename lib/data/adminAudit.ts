import { Types, type ClientSession } from "mongoose";
import { connectDB } from "@/lib/db";
import AdminAuditLog, { type AdminAuditAction } from "@/models/AdminAuditLog";

export interface AuditEntryInput {
  /** null when the system (not a person) performed the action. */
  adminId: string | null;
  action: AdminAuditAction;
  targetUserId: string;
  reason?: string;
}

/**
 * Appends one audit row. Throws on failure on purpose. Pass the `session` of
 * the transaction that makes the state change, so the change and its record
 * commit together or not at all.
 */
export async function writeAuditEntry(entry: AuditEntryInput, session?: ClientSession): Promise<void> {
  await connectDB();
  // Array form: Model.create only accepts options (session) with an array.
  await AdminAuditLog.create(
    [
      {
        adminId: entry.adminId ? new Types.ObjectId(entry.adminId) : null,
        action: entry.action,
        targetUserId: new Types.ObjectId(entry.targetUserId),
        reason: entry.reason,
      },
    ],
    { session }
  );
}
