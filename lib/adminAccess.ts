import { Types } from "mongoose";
import { isAdminEmail, type UserRole } from "@/lib/auth";
import User from "@/models/User";

// Node-only (writes to Mongo) — never import this from proxy.ts, which runs on
// the Edge runtime and can't reach Mongoose. Call from login/verify-email/
// refresh route handlers right before signing the JWT.
//
// ADMIN_EMAILS is the single source of truth for who is admin: an email added
// is promoted, an email removed is demoted at its next login/refresh. An
// empty/unset ADMIN_EMAILS therefore means "no admins" — intended, so a
// forgotten env var fails closed rather than leaving stale admins.
export async function resolveRole(user: {
  _id: Types.ObjectId;
  email: string;
  role: UserRole;
}): Promise<UserRole> {
  const role: UserRole = isAdminEmail(user.email) ? "admin" : "user";
  if (role !== user.role) {
    await User.findByIdAndUpdate(user._id, { role });
  }
  return role;
}

// Feeds the admin user list's "last active" column. Called at the same three
// points as resolveRole (login, verify-email, refresh).
export async function recordLogin(userId: Types.ObjectId): Promise<void> {
  await User.updateOne({ _id: userId }, { lastLoginAt: new Date() });
}
