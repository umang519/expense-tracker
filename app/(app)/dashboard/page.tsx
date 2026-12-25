import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Expense from "@/models/Expense";
import Link from "next/link";
import AccountLink from "@/components/month/AccountLink";
import CategoryBreakdown from "@/components/month/CategoryBreakdown";
import MonthHero from "@/components/month/MonthHero";
import ExpenseList from "@/components/ExpenseList";
import RecurringLoggedBanner from "@/components/RecurringLoggedBanner";
import GettingStartedChecklist from "@/components/GettingStartedChecklist";
import { currentMonth, monthLabel } from "@/lib/format";
import { getMonthlySummary } from "@/lib/data/summary";
import { getExpensesForMonth, getCategoriesForUser } from "@/lib/data/expenses";

export const preferredRegion = "bom1";

export default async function DashboardPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  if (!payload) redirect("/login");

  await connectDB();
  const user = await User.findById(payload.sub).select("-passwordHash").lean();
  if (!user) redirect("/login");

  const month = currentMonth();
  const currency = user.currency ?? "INR";

  // Fetch above-the-fold data on the server (in parallel) so the LCP content
  // ships with the initial HTML instead of waiting on a client-side fetch
  // after hydration.
  const [summary, expenses, categories, hasAnyExpense] = await Promise.all([
    getMonthlySummary(payload.sub, month),
    getExpensesForMonth(payload.sub, month),
    getCategoriesForUser(payload.sub),
    Expense.exists({ userId: payload.sub }),
  ]);
  const isNewUser = !hasAnyExpense;

  return (
    <main className="min-h-screen bg-app-canvas">
      <h1 className="sr-only">Dashboard</h1>
      <MonthHero
        month={month}
        currency={currency}
        initialSummary={summary}
        initialExpenses={expenses}
        isNewUser={isNewUser}
      >
        <div className="flex items-center justify-between">
          <Link href={`/month/${month}`} className="flex min-h-11 items-center gap-1 text-base font-semibold">
            {monthLabel(month)}
            <span aria-hidden="true" className="text-app-hero-muted">›</span>
          </Link>
          <AccountLink name={user.name} email={user.email} avatarUrl={user.avatarUrl} />
        </div>
      </MonthHero>

      <div className="mx-auto max-w-lg px-6 pt-6">
        {/* Auto-log notice — appears when recurring entries were generated on this open */}
        <RecurringLoggedBanner />

        {/* Dismissible first-run guide — only ever shown to accounts with zero expenses ever */}
        {isNewUser && <GettingStartedChecklist />}

        <CategoryBreakdown month={month} currency={currency} initialSummary={summary} />

        <ExpenseList
          month={month}
          currency={currency}
          initialExpenses={expenses}
          initialCategories={categories}
        />
      </div>
    </main>
  );
}
