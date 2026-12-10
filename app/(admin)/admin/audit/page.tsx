import Link from "next/link";
import { listAuditEntries, type AuditLogRow } from "@/lib/data/adminAudit";
import { AdminAuditQuerySchema } from "@/lib/validation";
import { ADMIN_AUDIT_ACTIONS, ADMIN_AUDIT_ACTION_LABELS, type AdminAuditAction } from "@/lib/adminAuditActions";
import { formatAdminTime, groupByAdminDay } from "@/lib/adminFormat";
import Pagination from "@/components/admin/Pagination";
import { adm } from "@/components/admin/styles";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pageHref(action: AdminAuditAction | undefined, page: number): string {
  const params = new URLSearchParams();
  if (action) params.set("action", action);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/audit?${qs}` : "/admin/audit";
}

type Tone = "danger" | "warn" | "ok" | "neutral";

// The dot's colour is a quick severity cue; the action name beside it says the same in words.
const ACTION_TONE: Record<AdminAuditAction, Tone> = {
  admin_reauth: "neutral",
  disable_user: "danger",
  enable_user: "ok",
  revoke_sessions: "warn",
  mark_email_verified: "ok",
  resend_verification: "neutral",
  delete_user: "danger",
  cleanup_unverified: "warn",
};

const TONE_DOT_CLASS: Record<Tone, string> = {
  danger: "bg-adm-danger-fill",
  warn: "bg-adm-warn",
  ok: "bg-adm-ok",
  neutral: "bg-adm-line-strong",
};

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const parsed = AdminAuditQuerySchema.safeParse({
    action: typeof raw.action === "string" && raw.action ? raw.action : undefined,
    page: typeof raw.page === "string" ? raw.page : undefined,
  });
  const query = parsed.success ? parsed.data : AdminAuditQuerySchema.parse({});
  const result = await listAuditEntries(query.page, query.action);
  const days = groupByAdminDay(result.rows);

  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className={adm.pageTitle}>Audit log</h1>
        <p className={`${adm.mutedText} tabular-nums`}>{result.total} entries</p>
      </header>

      <form method="get" className="flex flex-wrap items-center gap-2">
        <select name="action" defaultValue={query.action ?? ""} aria-label="Action" className={adm.input}>
          <option value="">All actions</option>
          {ADMIN_AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>
              {ADMIN_AUDIT_ACTION_LABELS[a]}
            </option>
          ))}
        </select>
        <button type="submit" className={adm.buttonPrimary}>
          Apply filter
        </button>
        {query.action && (
          <Link href="/admin/audit" className={adm.button}>
            Reset
          </Link>
        )}
      </form>

      {days.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-medium text-adm-ink">No audit entries yet</p>
          <p className={`${adm.mutedText} mt-1`}>Disabling, deleting or verifying an account will show up here.</p>
        </div>
      ) : (
        <div className="space-y-8">
          {days.map((group) => (
            <section key={group.day} aria-label={group.day}>
              <h2 className={adm.sectionTitle}>{group.day}</h2>
              <ol className="ml-1 mt-3 border-l border-adm-line">
                {group.rows.map((row) => (
                  <AuditEntry key={row.id} row={row} />
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      <Pagination
        page={result.page}
        totalPages={result.totalPages}
        hrefFor={(page) => pageHref(query.action, page)}
        previousLabel="Newer"
        nextLabel="Older"
      />
    </div>
  );
}

function AuditEntry({ row }: { row: AuditLogRow }) {
  const actor = row.isSystem ? "System" : (row.adminEmail ?? "Removed admin");
  // Falls back to neutral if a log row predates a renamed action.
  const tone = ACTION_TONE[row.action] ?? "neutral";
  return (
    <li className="relative pb-6 pl-6 last:pb-0">
      <span
        aria-hidden="true"
        className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-adm-canvas ${TONE_DOT_CLASS[tone]}`}
      />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <p className="text-sm font-medium text-adm-ink">{ADMIN_AUDIT_ACTION_LABELS[row.action] ?? row.action}</p>
        <p className="text-xs tabular-nums text-adm-muted">{formatAdminTime(row.createdAt)}</p>
      </div>
      <p className="mt-0.5 break-all text-sm text-adm-muted">
        {row.targetEmail ? (
          <Link href={`/admin/users/${row.targetUserId}`} className={`rounded ${adm.link}`}>
            {row.targetEmail}
          </Link>
        ) : (
          <span className="italic">Deleted account</span>
        )}
      </p>
      {row.reason && (
        <p className="mt-1.5 border-l-2 border-adm-line-strong pl-3 text-sm text-adm-ink">{row.reason}</p>
      )}
      <p className="mt-1.5 text-xs text-adm-muted">By {actor}</p>
    </li>
  );
}
