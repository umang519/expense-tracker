import Link from "next/link";
import { listUsers, type AdminUserListItem } from "@/lib/data/adminUsers";
import { AdminUserListQuerySchema, type AdminUserListQuery } from "@/lib/validation";
import { formatAdminDate } from "@/lib/adminFormat";
import UserStatusBadges from "@/components/admin/UserStatusBadges";
import UserAvatar from "@/components/admin/UserAvatar";
import Pagination from "@/components/admin/Pagination";
import { SearchIcon } from "@/components/admin/AdminIcons";
import { adm } from "@/components/admin/styles";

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
    <div className="space-y-5">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className={adm.pageTitle}>Users</h1>
        <p className={`${adm.mutedText} tabular-nums`}>{result.total} found</p>
      </header>

      {!parsed.success && (
        <p className="text-sm text-adm-warn">Some filters in the link were invalid and were ignored.</p>
      )}

      <FilterForm query={query} />

      {result.users.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-medium text-adm-ink">No users match these filters</p>
          <p className={`${adm.mutedText} mt-1`}>
            <Link href="/admin/users" className={adm.link}>
              Clear the filters
            </Link>{" "}
            to see everyone.
          </p>
        </div>
      ) : (
        <>
          <UserList users={result.users} />
          <UserTable users={result.users} />
        </>
      )}

      <Pagination page={result.page} totalPages={result.totalPages} hrefFor={(page) => pageHref(query, page)} />
    </div>
  );
}

function FilterForm({ query }: { query: AdminUserListQuery }) {
  return (
    <form method="get" className={`${adm.panel} flex flex-wrap items-center gap-2 p-3`}>
      <div className="relative min-w-[12rem] flex-1">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-adm-muted" />
        <input
          type="search"
          name="q"
          defaultValue={query.q ?? ""}
          placeholder="Search by email or name"
          aria-label="Search by email or name"
          maxLength={100}
          className={`${adm.input} w-full pl-9`}
        />
      </div>
      <select name="status" defaultValue={query.status ?? ""} aria-label="Status" className={adm.input}>
        <option value="">Any status</option>
        <option value="active">Active</option>
        <option value="disabled">Disabled</option>
      </select>
      <select name="verified" defaultValue={query.verified ?? ""} aria-label="Email verified" className={adm.input}>
        <option value="">Verified or not</option>
        <option value="true">Verified</option>
        <option value="false">Unverified</option>
      </select>
      <select name="joinedWithinDays" defaultValue={query.joinedWithinDays ?? ""} aria-label="Joined" className={adm.input}>
        <option value="">Joined any time</option>
        <option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option>
      </select>
      <select name="sort" defaultValue={query.sort} aria-label="Sort" className={adm.input}>
        <option value="newest">Newest signup</option>
        <option value="lastActive">Last active</option>
      </select>
      <button type="submit" className={adm.buttonPrimary}>
        Apply filters
      </button>
      <Link href="/admin/users" className={adm.button}>
        Reset
      </Link>
    </form>
  );
}

/** Phones: one ruled list, one row per user. */
function UserList({ users }: { users: AdminUserListItem[] }) {
  return (
    <ul className={`${adm.panel} divide-y divide-adm-line overflow-hidden md:hidden`}>
      {users.map((u) => (
        <li key={u.id}>
          <Link href={`/admin/users/${u.id}`} className={`block p-4 hover:bg-adm-sunken ${adm.focusRing}`}>
            <div className="flex items-start gap-3">
              <UserAvatar name={u.name} email={u.email} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate text-sm font-medium text-adm-ink">{u.name ?? u.email}</p>
                  <UserStatusBadges user={u} />
                </div>
                {u.name && <p className="truncate text-xs text-adm-muted">{u.email}</p>}
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2 pl-12 text-xs">
              <Stat label="Joined" value={formatAdminDate(u.createdAt)} />
              <Stat label="Last active" value={formatAdminDate(u.lastLoginAt, "never")} />
              <Stat label="Expenses" value={String(u.expenseCount)} />
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-adm-muted">{label}</dt>
      <dd className="mt-0.5 text-adm-ink tabular-nums">{value}</dd>
    </div>
  );
}

/** Tablet/desktop: ruled table. */
function UserTable({ users }: { users: AdminUserListItem[] }) {
  return (
    <div className={`${adm.panel} hidden overflow-hidden md:block`}>
      <table className="w-full text-sm">
        <thead className="bg-adm-sunken text-xs text-adm-muted">
          <tr>
            <th scope="col" className="px-4 py-3 text-left font-medium">User</th>
            <th scope="col" className="px-4 py-3 text-left font-medium">Status</th>
            <th scope="col" className="px-4 py-3 text-left font-medium">Joined</th>
            <th scope="col" className="px-4 py-3 text-left font-medium">Last active</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Expenses</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-adm-line">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-adm-sunken">
              <td className="max-w-[20rem] px-4 py-3">
                <Link href={`/admin/users/${u.id}`} className={`flex items-center gap-3 rounded ${adm.focusRing}`}>
                  <UserAvatar name={u.name} email={u.email} />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-adm-ink">{u.name ?? u.email}</span>
                    {u.name && <span className="block truncate text-xs text-adm-muted">{u.email}</span>}
                  </span>
                </Link>
              </td>
              <td className="px-4 py-3"><UserStatusBadges user={u} /></td>
              <td className="whitespace-nowrap px-4 py-3 text-adm-muted">{formatAdminDate(u.createdAt)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-adm-muted">{formatAdminDate(u.lastLoginAt, "never")}</td>
              <td className="px-4 py-3 text-right tabular-nums text-adm-ink">{u.expenseCount}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
