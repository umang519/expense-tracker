import Link from "next/link";
import { listUsers, type AdminUserListItem } from "@/lib/data/adminUsers";
import { AdminUserListQuerySchema, type AdminUserListQuery } from "@/lib/validation";
import { formatAdminDate } from "@/lib/adminFormat";
import UserStatusBadges from "@/components/admin/UserStatusBadges";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValues(params: Record<string, string | string[] | undefined>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v) out[key] = v;
  }
  return out;
}

function pageHref(query: AdminUserListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.status) params.set("status", query.status);
  if (query.verified) params.set("verified", query.verified);
  if (query.joinedWithinDays) params.set("joinedWithinDays", query.joinedWithinDays);
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/users?${qs}` : "/admin/users";
}

// Auth is enforced by app/(admin)/layout.tsx and proxy.ts.
export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const parsed = AdminUserListQuerySchema.safeParse(firstValues(await searchParams));
  // A hand-edited bad URL shows the unfiltered list instead of an error page.
  const query = parsed.success ? parsed.data : AdminUserListQuerySchema.parse({});
  const result = await listUsers(query);

  return (
    <div className="space-y-4">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Users</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">{result.total} found</p>
      </header>

      {!parsed.success && (
        <p className="text-xs text-amber-700 dark:text-amber-300">Some filters in the link were invalid and were ignored.</p>
      )}

      <FilterForm query={query} />

      {result.users.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 py-12 text-center">No users match these filters.</p>
      ) : (
        <>
          <UserCards users={result.users} />
          <UserTable users={result.users} />
        </>
      )}

      {result.totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          <PageLink href={pageHref(query, result.page - 1)} disabled={result.page <= 1} label="← Previous" />
          <span className="text-gray-500 dark:text-gray-400">
            Page {result.page} of {result.totalPages}
          </span>
          <PageLink href={pageHref(query, result.page + 1)} disabled={result.page >= result.totalPages} label="Next →" />
        </nav>
      )}
    </div>
  );
}

const selectClass =
  "rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-2 py-2 text-sm text-gray-700 dark:text-gray-300";

function FilterForm({ query }: { query: AdminUserListQuery }) {
  return (
    <form method="get" className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-3 flex flex-wrap gap-2">
      <input
        type="search"
        name="q"
        defaultValue={query.q ?? ""}
        placeholder="Search email or name"
        aria-label="Search email or name"
        maxLength={100}
        className="flex-1 min-w-[12rem] rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
      />
      <select name="status" defaultValue={query.status ?? ""} aria-label="Status" className={selectClass}>
        <option value="">Any status</option>
        <option value="active">Active</option>
        <option value="disabled">Disabled</option>
      </select>
      <select name="verified" defaultValue={query.verified ?? ""} aria-label="Email verified" className={selectClass}>
        <option value="">Verified or not</option>
        <option value="true">Verified</option>
        <option value="false">Unverified</option>
      </select>
      <select name="joinedWithinDays" defaultValue={query.joinedWithinDays ?? ""} aria-label="Joined" className={selectClass}>
        <option value="">Joined any time</option>
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
      </select>
      <select name="sort" defaultValue={query.sort} aria-label="Sort" className={selectClass}>
        <option value="newest">Newest signup</option>
        <option value="lastActive">Last active</option>
      </select>
      <button type="submit" className="rounded-lg bg-violet-600 hover:bg-violet-700 px-4 py-2 text-sm font-semibold text-white">
        Apply
      </button>
      <Link href="/admin/users" className="rounded-lg px-3 py-2 text-sm text-gray-500 hover:text-gray-800 dark:hover:text-gray-200">
        Reset
      </Link>
    </form>
  );
}

/** Phones: one card per user. */
function UserCards({ users }: { users: AdminUserListItem[] }) {
  return (
    <ul className="md:hidden space-y-2">
      {users.map((u) => (
        <li key={u.id}>
          <Link
            href={`/admin/users/${u.id}`}
            className="block bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">{u.name ?? "—"}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{u.email}</p>
              </div>
              <UserStatusBadges user={u} />
            </div>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
              Joined {formatAdminDate(u.createdAt)} · Last active {formatAdminDate(u.lastLoginAt, "never")} ·{" "}
              {u.expenseCount} expenses
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Tablet/desktop: table. */
function UserTable({ users }: { users: AdminUserListItem[] }) {
  return (
    <div className="hidden md:block bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 dark:bg-gray-800/50 text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
          <tr>
            <th className="text-left font-medium px-4 py-3">User</th>
            <th className="text-left font-medium px-4 py-3">Status</th>
            <th className="text-left font-medium px-4 py-3">Joined</th>
            <th className="text-left font-medium px-4 py-3">Last active</th>
            <th className="text-right font-medium px-4 py-3">Expenses</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50">
              <td className="px-4 py-3 max-w-[18rem]">
                <Link href={`/admin/users/${u.id}`} className="block">
                  <span className="block font-medium text-gray-900 dark:text-gray-100 truncate">{u.name ?? "—"}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400 truncate">{u.email}</span>
                </Link>
              </td>
              <td className="px-4 py-3"><UserStatusBadges user={u} /></td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">{formatAdminDate(u.createdAt)}</td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">{formatAdminDate(u.lastLoginAt, "never")}</td>
              <td className="px-4 py-3 text-right text-gray-900 dark:text-gray-100 tabular-nums">{u.expenseCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PageLink({ href, disabled, label }: { href: string; disabled: boolean; label: string }) {
  if (disabled) return <span className="text-gray-300 dark:text-gray-600">{label}</span>;
  return (
    <Link href={href} className="text-violet-600 dark:text-violet-400 font-medium hover:underline">
      {label}
    </Link>
  );
}
