import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import AdminAuditLog, { type AdminAuditAction } from "@/models/AdminAuditLog";

export interface AuditEntryInput {
  /** null when the system (not a person) performed the action. */
  adminId: string | null;
  action: AdminAuditAction;
  targetUserId: string;
  reason?: string;
}

// Throws on failure on purpose: callers write the audit row BEFORE reporting
// success, so an action never "succeeds" without a record of it.
export async function writeAuditEntry(entry: AuditEntryInput): Promise<void> {
  await connectDB();
  await AdminAuditLog.create({
    adminId: entry.adminId ? new Types.ObjectId(entry.adminId) : null,
    action: entry.action,
    targetUserId: new Types.ObjectId(entry.targetUserId),
    reason: entry.reason,
  });
}
