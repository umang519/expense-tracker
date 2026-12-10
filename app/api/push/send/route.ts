import { NextRequest, NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cronAuth";
import { sendDailyReminderIfDue } from "@/lib/push";

// Vercel cron jobs make GET requests — handler must be GET
export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await sendDailyReminderIfDue();
  return NextResponse.json(result);
}
