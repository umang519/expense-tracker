import Link from "next/link";
import { getAdminStats } from "@/lib/data/admin";

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminOverviewPage() {
  const stats = await getAdminStats();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Overview</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Signups &amp; activity</p>
      </header>

      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <StatTile label="Total users" value={stats.totalUsers} href="/admin/users" />
        <StatTile label="Verified" value={stats.verifiedUsers} href="/admin/users?verified=true" />
        <StatTile label="New (7d)" value={stats.newUsersLast7Days} href="/admin/users?joinedWithinDays=7" />
        <StatTile label="New (30d)" value={stats.newUsersLast30Days} href="/admin/users?joinedWithinDays=30" />
        <StatTile label="Active (30d)" value={stats.activeUsersLast30Days} hint="Logged an expense" />
      </section>

      <SignupChart days={stats.signupsByDay} />
    </div>
  );
}

function StatTile({ label, value, href, hint }: { label: string; value: number; href?: string; hint?: string }) {
  const body = (
    <>
      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-1">{value}</p>
      {hint && <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{hint}</p>}
    </>
  );
  const className =
    "block bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4";
  if (!href) return <div className={className}>{body}</div>;
  return (
    <Link href={href} className={`${className} hover:border-violet-300 dark:hover:border-violet-700 transition-colors`}>
      {body}
    </Link>
  );
}

function SignupChart({ days }: { days: { date: string; count: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);

  return (
    <section className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4 lg:p-6">
      <div className="flex items-baseline justify-between mb-4">
        <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Signups — last 14 days</h2>
        <p className="text-xs text-gray-500 dark:text-gray-400">{total} total</p>
      </div>
      <div className="flex items-end gap-1 sm:gap-2 h-40" role="img" aria-label={`${total} signups in the last 14 days`}>
        {days.map((d) => (
          <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full gap-1" title={`${d.date}: ${d.count}`}>
            {d.count > 0 && <span className="text-[10px] text-gray-500 dark:text-gray-400">{d.count}</span>}
            <div
              className={`w-full rounded-t ${d.count > 0 ? "bg-violet-500" : "bg-gray-100 dark:bg-gray-800"}`}
              // Tallest bar uses 85% so its count label above still fits.
              style={{ height: d.count > 0 ? `${(d.count / max) * 85}%` : "2px" }}
            />
          </div>
        ))}
      </div>
      <div className="flex gap-1 sm:gap-2 mt-2">
        {days.map((d, i) => (
          <span key={d.date} className="flex-1 text-center text-[10px] text-gray-400 dark:text-gray-500">
            {/* Every other label keeps 14 dates readable at phone width. */}
            {i % 2 === 0 ? d.date.slice(8) : ""}
          </span>
        ))}
      </div>
    </section>
  );
}
