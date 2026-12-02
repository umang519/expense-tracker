import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_REAUTH_COOKIE_NAME,
  ADMIN_REAUTH_TTL_SECONDS,
  signAdminReauthToken,
  verifyPassword,
} from "@/lib/auth";
import { requireAdmin } from "@/lib/adminGuard";
import { writeAuditEntry } from "@/lib/data/adminAudit";
import { checkRateLimit } from "@/lib/rateLimit";
import { AdminReauthSchema } from "@/lib/validation";
import User from "@/models/User";

const REAUTH_ATTEMPT_LIMIT = 5;
const REAUTH_WINDOW_SECONDS = 15 * 60;

// Confirms the admin's password and grants a 15-minute "sudo" window for
// mutating admin actions (see lib/adminGuard.ts `recentAuth`).
export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;
  const { adminId } = guard.admin;

  // Keyed by account, not IP: a stolen admin session must not get unlimited
  // password guesses by rotating IPs.
  const allowed = await checkRateLimit("admin-reauth", adminId, REAUTH_ATTEMPT_LIMIT, REAUTH_WINDOW_SECONDS);
  if (!allowed) {
    return NextResponse.json({ error: "Too many attempts. Please try again later." }, { status: 429 });
  }

  const parsed = AdminReauthSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
  }

  const admin = await User.findById(adminId).select("passwordHash");
  if (!admin || !(await verifyPassword(parsed.data.password, admin.passwordHash))) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  await writeAuditEntry({ adminId, action: "admin_reauth", targetUserId: adminId });

  const response = NextResponse.json({ ok: true, expiresInSeconds: ADMIN_REAUTH_TTL_SECONDS });
  response.cookies.set(ADMIN_REAUTH_COOKIE_NAME, await signAdminReauthToken(adminId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    // Only ever sent to admin APIs — the rest of the app never sees it.
    path: "/api/admin",
    maxAge: ADMIN_REAUTH_TTL_SECONDS,
  });
  return response;
}
