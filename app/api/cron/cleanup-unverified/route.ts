import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cronAuth";
import { cleanupUnverifiedAccounts } from "@/lib/services/unverifiedCleanup";

// Daily Vercel Cron job (see vercel.json). Vercel Cron sends GET requests.
export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json(await cleanupUnverifiedAccounts());
}
