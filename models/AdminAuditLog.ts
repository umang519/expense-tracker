import mongoose, { Schema, Document, Model, Types } from "mongoose";

// Append-only record of every admin (or system) action against an account.
// The app never updates or deletes rows; keep it that way so the log stays
// trustworthy. Actions are added here as each phase of
// docs/ADMIN_USERS_PLAN.md introduces them.
export const ADMIN_AUDIT_ACTIONS = [
  "admin_reauth",
  "disable_user",
  "enable_user",
  "revoke_sessions",
  "mark_email_verified",
  "resend_verification",
] as const;
export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export interface IAdminAuditLog extends Document {
  /** null = the system (e.g. scheduled cleanup), not a person. */
  adminId: Types.ObjectId | null;
  action: AdminAuditAction;
  /** Account acted on. Not a ref: the user may since have been deleted. */
  targetUserId: Types.ObjectId;
  reason?: string;
  createdAt: Date;
}

const AdminAuditLogSchema = new Schema<IAdminAuditLog>(
  {
    adminId: { type: Schema.Types.ObjectId, default: null },
    action: { type: String, enum: ADMIN_AUDIT_ACTIONS, required: true },
    targetUserId: { type: Schema.Types.ObjectId, required: true },
    reason: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AdminAuditLogSchema.index({ targetUserId: 1, createdAt: -1 });
AdminAuditLogSchema.index({ createdAt: -1 });

const AdminAuditLog: Model<IAdminAuditLog> =
  mongoose.models.AdminAuditLog ??
  mongoose.model<IAdminAuditLog>("AdminAuditLog", AdminAuditLogSchema);

export default AdminAuditLog;
