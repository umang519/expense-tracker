import { NextRequest, NextResponse } from "next/server";
import { getActiveUserFromRequest } from "@/lib/session";
import { logDueExpenses } from "@/lib/services/recurringLogging";

export async function POST(req: NextRequest) {
  const auth = await getActiveUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json({ generated: await logDueExpenses(auth.userId) });
}
