import { NextRequest } from "next/server";
import { getUserFromRequest } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";

// Node-only (Mongoose) — never import from proxy.ts (Edge). lib/auth.ts stays
// Edge-safe, so the DB-backed checks live here.

export type SessionUser = NonNullable<Awaited<ReturnType<typeof getUserFromRequest>>>;

/**
 * True when the account still exists and is not disabled. One indexed
 * `_id` read; a JWT alone can't express "disabled since it was issued".
 */
export async function isAccountActive(userId: string): Promise<boolean> {
  await connectDB();
  const user = await User.findById(userId).select("disabledAt").lean();
  return Boolean(user && !user.disabledAt);
}

/**
 * Use this in every protected API route instead of getUserFromRequest():
 * same verified-JWT result, but null (→ 401) for disabled or deleted
 * accounts, so an admin disable takes effect on the very next request
 * instead of when the 1-day access token expires.
 */
export async function getActiveUserFromRequest(req: NextRequest): Promise<SessionUser | null> {
  const auth = await getUserFromRequest(req);
  if (!auth) return null;
  return (await isAccountActive(auth.userId)) ? auth : null;
}
