import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import {
  ADMIN_REAUTH_COOKIE_NAME,
  getUserFromRequest,
  verifyAdminReauthToken,
} from "@/lib/auth";
import User from "@/models/User";

export interface AdminContext {
  adminId: string;
  email: string;
}

export type AdminGuardResult =
  | { ok: true; admin: AdminContext }
  | { ok: false; response: NextResponse };

export interface RequireAdminOptions {
  /** Mutating actions: also demand a password check within the last 15 min. */
  recentAuth?: boolean;
}

export const REAUTH_REQUIRED_CODE = "REAUTH_REQUIRED";

function deny(status: 401 | 403, error: string, code?: string): AdminGuardResult {
  return { ok: false, response: NextResponse.json({ error, ...(code && { code }) }, { status }) };
}

/**
 * Gate for every /api/admin/** handler (proxy.ts doesn't cover /api/**).
 * Checks, in order: valid access JWT (401), admin claim (403), the account is
 * STILL an active admin in MongoDB (403 — a claim lives up to 1 day after a
 * demotion), and optionally a recent re-auth (403 REAUTH_REQUIRED).
 */
export async function requireAdmin(
  req: NextRequest,
  options: RequireAdminOptions = {}
): Promise<AdminGuardResult> {
  const auth = await getUserFromRequest(req);
  if (!auth) return deny(401, "Unauthorized");
  if (auth.role !== "admin") return deny(403, "Forbidden");

  await connectDB();
  const current = await User.findById(auth.userId).select("role disabledAt").lean();
  if (!current || current.role !== "admin" || current.disabledAt) {
    return deny(403, "Forbidden");
  }

  if (options.recentAuth) {
    const reauthToken = req.cookies.get(ADMIN_REAUTH_COOKIE_NAME)?.value;
    const reauthUserId = reauthToken ? await verifyAdminReauthToken(reauthToken) : null;
    if (reauthUserId !== auth.userId) {
      return deny(403, "Please confirm your password to continue", REAUTH_REQUIRED_CODE);
    }
  }

  return { ok: true, admin: { adminId: auth.userId, email: auth.email } };
}
