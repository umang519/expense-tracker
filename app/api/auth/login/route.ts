import { NextRequest, NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { connectDB } from "@/lib/db";
import {
  verifyPassword,
  signJWT,
  COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  generateRefreshToken,
  hashRefreshToken,
} from "@/lib/auth";
import { LoginSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { recordLogin, resolveRole } from "@/lib/adminAccess";
import { ACCOUNT_DISABLED_MESSAGE, EMAIL_NOT_VERIFIED_CODE } from "@/lib/accountStatus";
import { issueVerificationCode, isVerifyOtpOnCooldown } from "@/lib/verificationCode";
import User, { type IUser } from "@/models/User";
import RefreshToken from "@/models/RefreshToken";

/** Refuses the sign-in, first emailing a code unless one was sent in the last minute. */
async function refuseUnverified(user: IUser): Promise<NextResponse> {
  if (!isVerifyOtpOnCooldown(user.verifyOtpExpiresAt)) {
    try {
      await issueVerificationCode(user._id, user.email, "Enter this code to verify your email and sign in to Outlay.");
    } catch (err) {
      Sentry.captureException(err, { tags: { area: "auth", action: "login_verification_email" } });
      return NextResponse.json(
        { error: "Your email isn't verified yet, and we couldn't send you a code. Please try again." },
        { status: 502 }
      );
    }
  }
  return NextResponse.json(
    { error: "Verify your email to sign in. We've sent you a code.", code: EMAIL_NOT_VERIFIED_CODE },
    { status: 403 }
  );
}

export async function POST(req: NextRequest) {
  const allowed = await checkRateLimit("login", getClientIp(req), 10, 15 * 60);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 }
    );
  }

  const body = await req.json();
  const parsed = LoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  const { email, password, rememberMe } = parsed.data;

  await connectDB();

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Invalid email or password" },
      { status: 401 }
    );
  }

  // Checked only AFTER the password matches, so the disabled state is never
  // revealed to someone guessing at an email address.
  if (user.disabledAt) {
    return NextResponse.json(
      { error: ACCOUNT_DISABLED_MESSAGE, code: "ACCOUNT_DISABLED" },
      { status: 403 }
    );
  }

  // Also after the password check, so only the account's owner learns this or
  // can trigger an email.
  if (!user.isEmailVerified) return refuseUnverified(user);

  const role = await resolveRole(user);
  await recordLogin(user._id);
  const token = await signJWT({
    sub: user._id.toString(),
    email: user.email,
    role,
  });

  const response = NextResponse.json({
    user: {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      currency: user.currency,
    },
  });

  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TOKEN_TTL_SECONDS,
  });

  if (rememberMe) {
    const rawRefreshToken = generateRefreshToken();
    const tokenHash = await hashRefreshToken(rawRefreshToken);
    await RefreshToken.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
    });

    response.cookies.set(REFRESH_COOKIE_NAME, rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: REFRESH_TOKEN_TTL_SECONDS,
    });
  }

  return response;
}
