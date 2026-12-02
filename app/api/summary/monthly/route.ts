import { NextRequest, NextResponse } from "next/server";
import { getActiveUserFromRequest } from "@/lib/session";
import { getMonthlySummary } from "@/lib/data/summary";

export async function GET(req: NextRequest) {
  const auth = await getActiveUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month");

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "month param required (YYYY-MM)" }, { status: 400 });
  }

  const summary = await getMonthlySummary(auth.userId, month);
  return NextResponse.json(summary);
}
