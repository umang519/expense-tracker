import * as Sentry from "@sentry/nextjs";
import mongoose, { Types, type ClientSession } from "mongoose";
import { connectDB } from "@/lib/db";
import { writeAuditEntry } from "@/lib/data/adminAudit";
import { accountDisabledEmail, sendEmail } from "@/lib/email";
import { issueVerificationCode, isVerifyOtpOnCooldown } from "@/lib/verificationCode";
import { deleteAccount, maskEmail } from "@/lib/services/deleteAccount";
import User, { type IUser } from "@/models/User";
import RefreshToken from "@/models/RefreshToken";

// Business rules for admin actions on accounts (docs/ADMIN_USERS_PLAN.md
// phase 3). Route handlers only parse input and map AdminActionError to a
// response.
//
// Each state change and its audit row run in ONE transaction: both commit or
// neither does, so the audit log can't miss an action (or record one that
// didn't happen). Emails go out only after the commit.

export class AdminActionError extends Error {
  constructor(public readonly status: 400 | 404 | 409 | 429 | 502, message: string) {
    super(message);
    this.name = "AdminActionError";
  }
}

export interface AdminActionInput {
  adminId: string;
  targetUserId: string;
}

export interface AdminActionResult {
  message: string;
}

async function inTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } finally {
    await session.endSession();
  }
}

/**
 * Loads the target and enforces who may be acted on: not yourself, and not
 * another admin (admin rights come only from ADMIN_EMAILS — docs plan).
 */
async function loadActionableTarget({ adminId, targetUserId }: AdminActionInput): Promise<IUser> {
  if (adminId === targetUserId) {
    throw new AdminActionError(400, "You can't perform this action on your own account");
  }
  await connectDB();
  const target = await User.findById(targetUserId);
  if (!target) throw new AdminActionError(404, "User not found");
  if (target.role === "admin") {
    throw new AdminActionError(400, "Admin accounts can't be changed here. Remove them from ADMIN_EMAILS instead.");
  }
  return target;
}

async function revokeAllSessions(userId: Types.ObjectId, session: ClientSession): Promise<number> {
  const { deletedCount } = await RefreshToken.deleteMany({ userId }, { session });
  return deletedCount;
}

export async function disableUser(input: AdminActionInput, reason: string): Promise<AdminActionResult> {
  const target = await loadActionableTarget(input);

  await inTransaction(async (session) => {
    // Conditional update: of two concurrent requests only one matches.
    const { modifiedCount } = await User.updateOne(
      { _id: target._id, disabledAt: null },
      { disabledAt: new Date(), disabledReason: reason },
      { session }
    );
    if (modifiedCount === 0) throw new AdminActionError(409, "This account is already disabled");
    await revokeAllSessions(target._id, session);
    await writeAuditEntry({ ...input, action: "disable_user", reason }, session);
  });

  // Best effort, after commit: the account is disabled even if mail is down.
  try {
    const { html, text } = accountDisabledEmail(reason);
    await sendEmail({ to: target.email, subject: "Your Outlay account has been disabled", html, text });
  } catch (err) {
    Sentry.captureException(err, { tags: { area: "admin", action: "disable_user_email" } });
    return { message: "Account disabled. The notification email could not be sent." };
  }
  return { message: "Account disabled and the user was emailed." };
}

export async function enableUser(input: AdminActionInput): Promise<AdminActionResult> {
  const target = await loadActionableTarget(input);

  await inTransaction(async (session) => {
    const { modifiedCount } = await User.updateOne(
      { _id: target._id, disabledAt: { $ne: null } },
      { $unset: { disabledAt: 1, disabledReason: 1 } },
      { session }
    );
    if (modifiedCount === 0) throw new AdminActionError(409, "This account is not disabled");
    await writeAuditEntry({ ...input, action: "enable_user" }, session);
  });
  return { message: "Account re-enabled. The user can sign in again." };
}

export async function revokeUserSessions(input: AdminActionInput): Promise<AdminActionResult> {
  const target = await loadActionableTarget(input);

  const count = await inTransaction(async (session) => {
    const revoked = await revokeAllSessions(target._id, session);
    await writeAuditEntry({ ...input, action: "revoke_sessions", reason: `${revoked} session(s) revoked` }, session);
    return revoked;
  });
  return {
    message: `Signed out of ${count} remembered session(s). An open tab stays signed in for up to 1 day unless the account is also disabled.`,
  };
}

export async function markEmailVerified(input: AdminActionInput): Promise<AdminActionResult> {
  const target = await loadActionableTarget(input);

  await inTransaction(async (session) => {
    const { modifiedCount } = await User.updateOne(
      { _id: target._id, isEmailVerified: false },
      { isEmailVerified: true, $unset: { verifyOtp: 1, verifyOtpExpiresAt: 1 } },
      { session }
    );
    if (modifiedCount === 0) throw new AdminActionError(409, "Email is already verified");
    await writeAuditEntry({ ...input, action: "mark_email_verified" }, session);
  });
  return { message: "Email marked as verified." };
}

/**
 * Permanently deletes a non-admin account and all its data. The admin must
 * type the user's email as confirmation (guards against deleting the wrong
 * account from a stale tab). The audit row keeps only a masked email.
 */
export async function deleteUserByAdmin(input: AdminActionInput, confirmEmail: string): Promise<AdminActionResult> {
  const target = await loadActionableTarget(input);
  if (confirmEmail.trim().toLowerCase() !== target.email) {
    throw new AdminActionError(400, "The email you typed doesn't match this account");
  }

  const deleted = await deleteAccount(input.targetUserId, {
    audit: { ...input, action: "delete_user", reason: `Deleted ${maskEmail(target.email)}` },
  });
  if (!deleted) throw new AdminActionError(404, "User not found");
  return { message: "Account and all its data were permanently deleted." };
}

// Not transactional: sending an email can't be rolled back. The audit row is
// written only after the email was accepted by the mail server.
export async function resendVerification(input: AdminActionInput): Promise<AdminActionResult> {
  const target = await loadActionableTarget(input);
  if (target.isEmailVerified) throw new AdminActionError(409, "Email is already verified");
  if (isVerifyOtpOnCooldown(target.verifyOtpExpiresAt)) {
    throw new AdminActionError(429, "A code was sent less than a minute ago. Try again shortly.");
  }

  try {
    await issueVerificationCode(target._id, target.email, "Here is a new verification code for your Outlay account.");
  } catch (err) {
    Sentry.captureException(err, { tags: { area: "admin", action: "resend_verification" } });
    throw new AdminActionError(502, "The email could not be sent. Check the mail settings and try again.");
  }
  await writeAuditEntry({ ...input, action: "resend_verification" });
  return { message: "A new verification code was emailed to the user." };
}
