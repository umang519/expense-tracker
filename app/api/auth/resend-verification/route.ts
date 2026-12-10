import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { issueVerificationCode, isVerifyOtpOnCooldown } from "@/lib/verificationCode";
import User from "@/models/User";

export async function POST(req: NextRequest) {
  const allowed = await checkRateLimit("resend-verification", getClientIp(req), 5, 60 * 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await req.json();
  const email = (body.email ?? "").trim().toLowerCase();

  if (!email) {
    return NextResponse.json({ error: "Email is required" }, { status: 400 });
  }

  await connectDB();

  const user = await User.findOne({ email });
  if (!user) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  if (user.isEmailVerified) {
    return NextResponse.json({ error: "Email already verified" }, { status: 400 });
  }

  if (isVerifyOtpOnCooldown(user.verifyOtpExpiresAt)) {
    return NextResponse.json({ error: "Please wait 60 seconds before requesting a new code" }, { status: 429 });
  }

  try {
    await issueVerificationCode(user._id, user.email, "Here is your new verification code for Outlay.");
  } catch {
    return NextResponse.json({ error: "Failed to send email. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
