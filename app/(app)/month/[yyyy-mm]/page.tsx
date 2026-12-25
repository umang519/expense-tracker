import { cookies } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Link from "next/link";
import CategoryBreakdown from "@/components/month/CategoryBreakdown";
import MonthHero from "@/components/month/MonthHero";
import RecapButton from "@/components/recap/RecapButton";
import ExpenseList from "@/components/ExpenseList";
import { monthLabel, adjacentMonths, currentMonth } from "@/lib/format";
import { getMonthlySummary } from "@/lib/data/summary";
import { getExpensesForMonth, getCategoriesForUser } from "@/lib/data/expenses";

export const preferredRegion = "bom1";

type Props = { params: Promise<{ "yyyy-mm": string }> };

export default async function MonthPage({ params }: Props) {
  const { "yyyy-mm": month } = await params;

  if (!/^\d{4}-\d{2}$/.test(month)) notFound();

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  if (!payload) redirect("/login");

  await connectDB();
  const user = await User.findById(payload.sub).select("-passwordHash").lean();
  if (!user) redirect("/login");

  const currency = user.currency ?? "INR";
  const { prev, next } = adjacentMonths(month);
  const now = currentMonth();
  const isFuture = month > now;

  const [summary, expenses, categories] = await Promise.all([
    getMonthlySummary(payload.sub, month),
    getExpensesForMonth(payload.sub, month),
    getCategoriesForUser(payload.sub),
  ]);

  return (
    <main className="min-h-screen bg-app-canvas">
      <MonthHero month={month} currency={currency} initialSummary={summary} initialExpenses={expenses}>
        <nav aria-label="Change month" className="-mx-3 flex items-center justify-between">
          <Link
            href={`/month/${prev}`}
            aria-label={`Previous month, ${monthLabel(prev)}`}
            className="flex h-11 w-11 items-center justify-center rounded-full text-2xl text-app-hero-muted"
          >
            ‹
          </Link>
          <h1 className="text-base font-semibold">{monthLabel(month)}</h1>
          {isFuture ? (
            <span className="h-11 w-11" />
          ) : (
            <Link
              href={`/month/${next}`}
              aria-label={`Next month, ${monthLabel(next)}`}
              className="flex h-11 w-11 items-center justify-center rounded-full text-2xl text-app-hero-muted"
            >
              ›
            </Link>
          )}
        </nav>
      </MonthHero>

      <div className="mx-auto max-w-lg px-6 pt-6">
        <CategoryBreakdown month={month} currency={currency} initialSummary={summary} />
        {expenses.length > 0 && (
          <RecapButton
            month={month}
            currency={currency}
            className="mb-6 h-12 w-full rounded-2xl border border-app-accent text-[15px] font-semibold text-app-accent"
          />
        )}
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
