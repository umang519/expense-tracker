import Link from "next/link";
import { getAdminStats } from "@/lib/data/admin";
import SignupsChart from "@/components/admin/SignupsChart";
import { ChevronRightIcon } from "@/components/admin/AdminIcons";
import { adm } from "@/components/admin/styles";

function recentSignupsHeadline(count: number): string {
  if (count === 0) return "No new signups in the last 7 days";
  if (count === 1) return "1 person joined in the last 7 days";
  return `${count} people joined in the last 7 days`;
}

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminOverviewPage() {
  const stats = await getAdminStats();

  return (
    <div className="space-y-8">
      <h1 className="max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-adm-ink lg:text-4xl">
        {recentSignupsHeadline(stats.newUsersLast7Days)}
      </h1>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10">
        <SignupsChart days={stats.signupsByDay} />

        <section aria-labelledby="figures-heading">
          <h2 id="figures-heading" className={adm.sectionTitle}>
            Users
          </h2>
          <ul className="mt-2 divide-y divide-adm-line border-y border-adm-line">
            <Figure label="All users" value={stats.totalUsers} href="/admin/users" />
            <Figure label="Verified email" value={stats.verifiedUsers} href="/admin/users?verified=true" />
            <Figure label="Joined in the last 30 days" value={stats.newUsersLast30Days} href="/admin/users?joinedWithinDays=30" />
            <Figure label="Active in the last 30 days" value={stats.activeUsersLast30Days} hint="Added at least one expense" />
          </ul>
        </section>
      </div>
    </div>
  );
}

interface FigureProps {
  label: string;
  value: number;
  href?: string;
  hint?: string;
}

function Figure({ label, value, href, hint }: FigureProps) {
  const body = (
    <>
      <span className="min-w-0">
        <span className="block text-sm text-adm-ink">{label}</span>
        {hint && <span className="block text-xs text-adm-muted">{hint}</span>}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="text-lg font-semibold tabular-nums text-adm-ink">{value}</span>
        {/* Reserves the chevron's width so figures stay aligned in unlinked rows. */}
        <span className="w-4 text-adm-muted">{href && <ChevronRightIcon />}</span>
      </span>
    </>
  );
  const rowClass = "flex items-center justify-between gap-3 py-3";
  return (
    <li>
      {href ? (
        <Link href={href} className={`${rowClass} -mx-2 rounded-md px-2 hover:bg-adm-sunken ${adm.focusRing}`}>
          {body}
        </Link>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
    </li>
  );
}
