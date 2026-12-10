import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { connectDB } from "@/lib/db";
import { getActiveUserFromRequest } from "@/lib/session";
import { sendEmail, otpEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import User from "@/models/User";

function generateOtp() {
  return String(Math.floor(100000 + crypto.randomInt(900000)));
}

function hashOtp(otp: string) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

export async function POST(req: NextRequest) {
  const user = await getActiveUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowed = await checkRateLimit("email-change", getClientIp(req), 5, 60 * 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await req.json();
  const newEmail = (body.email ?? "").trim().toLowerCase();

  if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
    return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 });
  }

  await connectDB();

  const existing = await User.findOne({ email: newEmail });
  if (existing) {
    return NextResponse.json({ error: "That email is already in use" }, { status: 409 });
  }

  const otp = generateOtp();
  const hashed = hashOtp(otp);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  await User.findByIdAndUpdate(user.userId, {
    pendingEmail: newEmail,
    emailOtp: hashed,
    emailOtpExpiresAt: expiresAt,
  });

  try {
    const { html, text } = otpEmail(otp, `Enter this code to confirm ${newEmail} as your new email address.`);
    await sendEmail({
      to: newEmail,
      subject: "Your Outlay verification code",
      html,
      text,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: `Email failed: ${msg}` }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
