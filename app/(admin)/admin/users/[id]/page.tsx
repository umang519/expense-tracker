import Link from "next/link";
import { notFound } from "next/navigation";
import { getUserDetail, type AdminUserDetail } from "@/lib/data/adminUsers";
import { ObjectIdSchema } from "@/lib/validation";
import { formatAdminDate, formatAdminDateTime } from "@/lib/adminFormat";
import UserStatusBadges from "@/components/admin/UserStatusBadges";
import UserActionsPanel from "@/components/admin/UserActionsPanel";
import UserAvatar from "@/components/admin/UserAvatar";
import { ChevronLeftIcon } from "@/components/admin/AdminIcons";
import { adm } from "@/components/admin/styles";
import { ADMIN_AUDIT_ACTION_LABELS } from "@/lib/adminAuditActions";

const AUDIT_ACTION_LABELS: Record<string, string> = ADMIN_AUDIT_ACTION_LABELS;

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!ObjectIdSchema.safeParse(id).success) notFound();
  const user = await getUserDetail(id);
  if (!user) notFound();

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className={`inline-flex items-center gap-1 rounded text-sm ${adm.link}`}>
        <ChevronLeftIcon />
        All users
      </Link>

      <header className="flex flex-wrap items-center gap-4">
        <UserAvatar name={user.name} email={user.email} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className={`${adm.pageTitle} truncate`}>{user.name ?? user.email}</h1>
          {user.name && <p className="break-all text-sm text-adm-muted">{user.email}</p>}
        </div>
        <UserStatusBadges user={user} />
      </header>

      {/* Actions come first in the DOM so phones show them before the data; on
          desktop they move to a right-hand column. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <aside className="lg:col-start-2 lg:row-start-1">
          {user.role === "admin" ? (
            <p className={`${adm.panel} p-4 ${adm.mutedText}`}>
              Admin accounts can&apos;t be changed here. Admin access is controlled by the ADMIN_EMAILS setting.
            </p>
          ) : (
            <UserActionsPanel
              userId={user.id}
              email={user.email}
              isDisabled={Boolean(user.disabledAt)}
              isEmailVerified={user.isEmailVerified}
              activeSessions={user.usage.activeSessions}
            />
          )}
        </aside>

        <div className="space-y-8 lg:col-start-1 lg:row-start-1">
          <AccountSection user={user} />
          <UsageSection user={user} />
          <HistorySection user={user} />
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className={adm.sectionTitle}>{title}</h2>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-2.5 text-sm">
      <dt className="shrink-0 text-adm-muted">{label}</dt>
      <dd className="break-all text-right text-adm-ink">{value}</dd>
    </div>
  );
}

const listClass = "mt-2 divide-y divide-adm-line border-y border-adm-line";

function AccountSection({ user }: { user: AdminUserDetail }) {
  return (
    <Section title="Account">
      <dl className={listClass}>
        <Row label="Name" value={user.name ?? "—"} />
        <Row label="Role" value={user.role === "admin" ? "Admin" : "User"} />
        <Row label="Email verified" value={user.isEmailVerified ? "Yes" : "No"} />
        {user.pendingEmail && <Row label="Pending email change" value={user.pendingEmail} />}
        <Row label="Currency" value={user.currency} />
        <Row label="Joined" value={formatAdminDateTime(user.createdAt)} />
        <Row label="Last active" value={formatAdminDateTime(user.lastLoginAt, "never")} />
        {user.disabledAt && <Row label="Disabled on" value={formatAdminDateTime(user.disabledAt)} />}
        {user.disabledReason && <Row label="Disabled reason" value={user.disabledReason} />}
      </dl>
    </Section>
  );
}

function UsageSection({ user }: { user: AdminUserDetail }) {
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
    <Section title="Usage">
      <dl className={listClass}>
        {counts.map(([label, value]) => (
          <Row key={label} label={label} value={<span className="tabular-nums">{value}</span>} />
        ))}
        <Row label="First expense" value={formatAdminDate(usage.firstExpenseDate)} />
        <Row label="Latest expense" value={formatAdminDate(usage.lastExpenseDate)} />
      </dl>
      <p className="mt-3 text-xs text-adm-muted">Counts only. Amounts and notes stay private to the user.</p>
    </Section>
  );
}

function HistorySection({ user }: { user: AdminUserDetail }) {
  return (
    <Section title="Admin history">
      {user.auditHistory.length === 0 ? (
        <p className={`${adm.mutedText} mt-2`}>No admin actions on this account.</p>
      ) : (
        <ul className={listClass}>
          {user.auditHistory.map((entry) => (
            <li key={entry.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-2.5 text-sm">
              <span className="text-adm-ink">
                {AUDIT_ACTION_LABELS[entry.action] ?? entry.action}
                {entry.reason && <span className="text-adm-muted">: {entry.reason}</span>}
              </span>
              <span className="text-xs text-adm-muted">
                {formatAdminDateTime(entry.createdAt)} by {entry.byAdminId ? "an admin" : "the system"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
