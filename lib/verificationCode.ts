import crypto from "crypto";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { sendEmail, otpEmail } from "@/lib/email";
import User from "@/models/User";

export const VERIFY_OTP_TTL_MS = 15 * 60 * 1000;
// A code issued less than this long ago is "just sent" — callers enforce the
// cooldown so users can't spam the mailbox (or our SMTP quota).
export const VERIFY_OTP_COOLDOWN_MS = 60 * 1000;

export function hashOtp(otp: string): string {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

function generateOtp(): string {
  return String(Math.floor(100000 + crypto.randomInt(900000)));
}

/** True when a verification code was issued within the cooldown window. */
export function isVerifyOtpOnCooldown(verifyOtpExpiresAt: Date | undefined): boolean {
  if (!verifyOtpExpiresAt) return false;
  const issuedAt = verifyOtpExpiresAt.getTime() - VERIFY_OTP_TTL_MS;
  return Date.now() - issuedAt < VERIFY_OTP_COOLDOWN_MS;
}

/**
 * Emails a fresh verification code and stores its hash on the user.
 * Throws if sending fails. Nothing is stored then, so the cooldown doesn't
 * block another try and any earlier code still works.
 */
export async function issueVerificationCode(userId: Types.ObjectId, email: string, purpose: string): Promise<void> {
  await connectDB();
  const otp = generateOtp();
  const { html, text } = otpEmail(otp, purpose);
  await sendEmail({ to: email, subject: "New verification code — Outlay", html, text });
  await User.findByIdAndUpdate(userId, {
    verifyOtp: hashOtp(otp),
    verifyOtpExpiresAt: new Date(Date.now() + VERIFY_OTP_TTL_MS),
  });
}
