import { Types, type ClientSession } from "mongoose";
import { connectDB } from "@/lib/db";
import AdminAuditLog, { type AdminAuditAction } from "@/models/AdminAuditLog";
import User from "@/models/User";

export const AUDIT_PAGE_SIZE = 50;

export interface AuditLogRow {
  id: string;
  action: AdminAuditAction;
  /** Email of the admin, null for system actions or a since-removed admin. */
  adminEmail: string | null;
  isSystem: boolean;
  targetUserId: string;
  /** Null once the account has been deleted. */
  targetEmail: string | null;
  reason: string | null;
  createdAt: string;
}

export interface AuditLogPage {
  rows: AuditLogRow[];
  page: number;
  totalPages: number;
  total: number;
}

/** Newest first. Emails are resolved for the whole page in one query (no N+1). */
export async function listAuditEntries(page: number, action?: AdminAuditAction): Promise<AuditLogPage> {
  await connectDB();
  const filter = action ? { action } : {};
  const [docs, total] = await Promise.all([
    AdminAuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * AUDIT_PAGE_SIZE)
      .limit(AUDIT_PAGE_SIZE)
      .lean(),
    AdminAuditLog.countDocuments(filter),
  ]);

  const userIds = new Set<string>();
  for (const d of docs) {
    userIds.add(String(d.targetUserId));
    if (d.adminId) userIds.add(String(d.adminId));
  }
  const users = await User.find({ _id: { $in: [...userIds] } }).select("email").lean();
  const emailById = new Map(users.map((u) => [String(u._id), u.email]));

  return {
    rows: docs.map((d) => ({
      id: String(d._id),
      action: d.action,
      adminEmail: d.adminId ? emailById.get(String(d.adminId)) ?? null : null,
      isSystem: d.adminId === null,
      targetUserId: String(d.targetUserId),
      targetEmail: emailById.get(String(d.targetUserId)) ?? null,
      reason: d.reason ?? null,
      createdAt: d.createdAt.toISOString(),
    })),
    page,
    total,
    totalPages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
  };
}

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
