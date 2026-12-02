import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { connectDB } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { RegisterSchema } from "@/lib/validation";
import { sendEmail, otpEmail } from "@/lib/email";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureCategoryCatalog } from "@/lib/categoryCatalogApply";
import User from "@/models/User";
import Category from "@/models/Category";

async function discardUser(userId: unknown) {
  await Promise.all([
    Category.deleteMany({ userId }),
    User.findByIdAndDelete(userId),
  ]);
}

function generateOtp() {
  return String(Math.floor(100000 + crypto.randomInt(900000)));
}

function hashOtp(otp: string) {
  return crypto.createHash("sha256").update(otp).digest("hex");
}

export async function POST(req: NextRequest) {
  const allowed = await checkRateLimit("register", getClientIp(req), 5, 60 * 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await req.json();
  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  const { email, password, name } = parsed.data;

  await connectDB();

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 400 });
  }

  const passwordHash = await hashPassword(password);
  const otp = generateOtp();
  const hashed = hashOtp(otp);
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  const user = await User.create({
    email,
    passwordHash,
    name,
    isEmailVerified: false,
    verifyOtp: hashed,
    verifyOtpExpiresAt: expiresAt,
  });

  // Seed the full category catalog (lib/categoryCatalog.ts) — same code path
  // that upgrades existing users, so a partial seed can't leave duplicates.
  try {
    await ensureCategoryCatalog(String(user._id));
  } catch {
    await discardUser(user._id);
    return NextResponse.json({ error: "Could not create your account. Please try again." }, { status: 500 });
  }

  try {
    const { html, text } = otpEmail(otp, "Enter this code to verify your email and activate your Outlay account.");
    await sendEmail({
      to: user.email,
      subject: "Verify your email — Outlay",
      html,
      text,
    });
  } catch {
    await discardUser(user._id);
    return NextResponse.json({ error: "Failed to send verification email. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ email: user.email }, { status: 201 });
}
