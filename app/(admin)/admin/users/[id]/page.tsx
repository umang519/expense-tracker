import Link from "next/link";
import { notFound } from "next/navigation";
import { getUserDetail, type AdminUserDetail } from "@/lib/data/adminUsers";
import { ObjectIdSchema } from "@/lib/validation";
import { formatAdminDate, formatAdminDateTime } from "@/lib/adminFormat";
import UserStatusBadges from "@/components/admin/UserStatusBadges";
import UserActionsPanel from "@/components/admin/UserActionsPanel";

const AUDIT_ACTION_LABELS: Record<string, string> = {
  admin_reauth: "Admin confirmed password",
  disable_user: "Account disabled",
  enable_user: "Account re-enabled",
  revoke_sessions: "Signed out everywhere",
  mark_email_verified: "Email marked verified",
  resend_verification: "Verification code resent",
};

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ObjectIdSchema.safeParse(id).success) notFound();
  const user = await getUserDetail(id);
  if (!user) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="text-sm text-violet-600 dark:text-violet-400 hover:underline">
        ← All users
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 truncate">{user.name ?? user.email}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 break-all">{user.email}</p>
        </div>
        <UserStatusBadges user={user} />
      </header>

      {user.role === "admin" ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Admin accounts can&apos;t be changed here. Admin access is controlled by the ADMIN_EMAILS setting.
        </p>
      ) : (
        <UserActionsPanel
          userId={user.id}
          isDisabled={Boolean(user.disabledAt)}
          isEmailVerified={user.isEmailVerified}
          activeSessions={user.usage.activeSessions}
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ProfileCard user={user} />
        <UsageCard user={user} />
      </div>

      <AuditCard user={user} />
    </div>
  );
}

const cardClass = "bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4 lg:p-6";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-gray-500 dark:text-gray-400 shrink-0">{label}</dt>
      <dd className="text-gray-900 dark:text-gray-100 text-right break-all">{value}</dd>
    </div>
  );
}

function ProfileCard({ user }: { user: AdminUserDetail }) {
  return (
    <section className={cardClass}>
      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">Account</h2>
      <dl className="divide-y divide-gray-100 dark:divide-gray-800">
        <Field label="Name" value={user.name ?? "—"} />
        <Field label="Role" value={user.role === "admin" ? "Admin" : "User"} />
        <Field label="Email verified" value={user.isEmailVerified ? "Yes" : "No"} />
        {user.pendingEmail && <Field label="Pending email change" value={user.pendingEmail} />}
        <Field label="Currency" value={user.currency} />
        <Field label="Joined" value={formatAdminDateTime(user.createdAt)} />
        <Field label="Last active" value={formatAdminDateTime(user.lastLoginAt, "never")} />
        {user.disabledAt && <Field label="Disabled on" value={formatAdminDateTime(user.disabledAt)} />}
        {user.disabledReason && <Field label="Disabled reason" value={user.disabledReason} />}
      </dl>
    </section>
  );
}

function UsageCard({ user }: { user: AdminUserDetail }) {
  const { usage } = user;
  const counts: [string, number][] = [
    ["Expenses", usage.expenses],
    ["Categories", usage.categories],
    ["Transactions", usage.transactions],
    ["Recurring", usage.recurring],
    ["Budgets", usage.budgets],
    ["Active sessions", usage.activeSessions],
    ["Push devices", usage.pushSubscriptions],
  ];
  return (
    <section className={cardClass}>
      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Usage</h2>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-4">
        {counts.map(([label, value]) => (
          <div key={label}>
            <p className="text-xl font-bold text-gray-900 dark:text-gray-100 tabular-nums">{value}</p>
            <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
          </div>
        ))}
      </div>
      <dl className="divide-y divide-gray-100 dark:divide-gray-800 border-t border-gray-100 dark:border-gray-800">
        <Field label="First expense" value={formatAdminDate(usage.firstExpenseDate)} />
        <Field label="Latest expense" value={formatAdminDate(usage.lastExpenseDate)} />
      </dl>
      <p className="text-xs text-gray-400 dark:text-gray-500 mt-3">
        Counts only — amounts and notes stay private to the user.
      </p>
    </section>
  );
}

function AuditCard({ user }: { user: AdminUserDetail }) {
  return (
    <section className={cardClass}>
      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-2">Admin history</h2>
      {user.auditHistory.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">No admin actions on this account.</p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-gray-800">
          {user.auditHistory.map((entry) => (
            <li key={entry.id} className="py-2 text-sm flex flex-wrap justify-between gap-2">
              <span className="text-gray-900 dark:text-gray-100">
                {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                {entry.reason && <span className="text-gray-500 dark:text-gray-400"> — {entry.reason}</span>}
              </span>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatAdminDateTime(entry.createdAt)} · {entry.byAdminId ? "admin" : "system"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
