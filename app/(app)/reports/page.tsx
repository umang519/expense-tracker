import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { currentYear } from "@/lib/format";
import { getYearlySummary } from "@/lib/data/summary";
import YearReport from "@/components/reports/YearReport";

export default async function ReportsPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  if (!payload) redirect("/login");

  await connectDB();
  const [user, summary] = await Promise.all([
    User.findById(payload.sub).select("currency").lean(),
    getYearlySummary(payload.sub, currentYear()),
  ]);

  return (
    <main className="min-h-screen bg-app-canvas">
      <YearReport initialData={summary} currency={user?.currency ?? "INR"} />
    </main>
  );
}
