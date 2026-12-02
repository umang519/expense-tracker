import Link from "next/link";
import { listAuditEntries, type AuditLogRow } from "@/lib/data/adminAudit";
import { AdminAuditQuerySchema } from "@/lib/validation";
import { ADMIN_AUDIT_ACTIONS, ADMIN_AUDIT_ACTION_LABELS, type AdminAuditAction } from "@/lib/adminAuditActions";
import { formatAdminDateTime } from "@/lib/adminFormat";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function pageHref(action: AdminAuditAction | undefined, page: number): string {
  const params = new URLSearchParams();
  if (action) params.set("action", action);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/audit?${qs}` : "/admin/audit";
}

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminAuditPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const parsed = AdminAuditQuerySchema.safeParse({
    action: typeof raw.action === "string" && raw.action ? raw.action : undefined,
    page: typeof raw.page === "string" ? raw.page : undefined,
  });
  const query = parsed.success ? parsed.data : AdminAuditQuerySchema.parse({});
  const result = await listAuditEntries(query.page, query.action);

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Audit log</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{result.total} entries</p>
      </header>

      <form method="get" className="flex flex-wrap gap-2">
        <select name="action" defaultValue={query.action ?? ""} aria-label="Action"
          className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-2 text-sm text-gray-700 dark:text-gray-300">
          <option value="">All actions</option>
          {ADMIN_AUDIT_ACTIONS.map((a) => (
            <option key={a} value={a}>{ADMIN_AUDIT_ACTION_LABELS[a]}</option>
          ))}
        </select>
        <button type="submit" className="rounded-lg bg-violet-600 hover:bg-violet-700 px-4 py-2 text-sm font-semibold text-white">
          Filter
        </button>
      </form>

      {result.rows.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 py-12 text-center">No audit entries yet.</p>
      ) : (
        <ul className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800">
          {result.rows.map((row) => <AuditRow key={row.id} row={row} />)}
        </ul>
      )}

      {result.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          {result.page > 1 ? <Link href={pageHref(query.action, result.page - 1)} className="text-violet-600 dark:text-violet-400 font-medium">← Newer</Link> : <span />}
          <span className="text-gray-500 dark:text-gray-400">Page {result.page} of {result.totalPages}</span>
          {result.page < result.totalPages ? <Link href={pageHref(query.action, result.page + 1)} className="text-violet-600 dark:text-violet-400 font-medium">Older →</Link> : <span />}
        </nav>
      )}
    </div>
  );
}

function AuditRow({ row }: { row: AuditLogRow }) {
  const actor = row.isSystem ? "System" : row.adminEmail ?? "Removed admin";
  return (
    <li className="p-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 text-sm">
      <div className="min-w-0">
        <p className="font-medium text-gray-900 dark:text-gray-100">{ADMIN_AUDIT_ACTION_LABELS[row.action] ?? row.action}</p>
        <p className="text-gray-600 dark:text-gray-400 break-all">
          {row.targetEmail ? (
            <Link href={`/admin/users/${row.targetUserId}`} className="text-violet-600 dark:text-violet-400 hover:underline">
              {row.targetEmail}
            </Link>
          ) : (
            <span className="italic">Deleted account</span>
          )}
          {row.reason && <span className="text-gray-500 dark:text-gray-400"> — {row.reason}</span>}
        </p>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 sm:text-right shrink-0">
        {formatAdminDateTime(row.createdAt)}
        <br className="hidden sm:block" />
        <span className="sm:hidden"> · </span>by {actor}
      </p>
    </li>
  );
}
