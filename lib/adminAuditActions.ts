// Every action the admin audit log can record. Kept free of Mongoose so it
// can be imported by client-safe code (lib/validation.ts, UI labels) as well
// as by models/AdminAuditLog.ts.
export const ADMIN_AUDIT_ACTIONS = [
  "admin_reauth",
  "disable_user",
  "enable_user",
  "revoke_sessions",
  "mark_email_verified",
  "resend_verification",
  "delete_user",
  "cleanup_unverified",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export const ADMIN_AUDIT_ACTION_LABELS: Record<AdminAuditAction, string> = {
  admin_reauth: "Admin confirmed password",
  disable_user: "Account disabled",
  enable_user: "Account re-enabled",
  revoke_sessions: "Signed out everywhere",
  mark_email_verified: "Email marked verified",
  resend_verification: "Verification code resent",
  delete_user: "Account deleted",
  cleanup_unverified: "Unverified account removed",
};
