import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminGuard";
import { getAdminStats } from "@/lib/data/admin";

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;

  const stats = await getAdminStats();
  return NextResponse.json(stats);
}
