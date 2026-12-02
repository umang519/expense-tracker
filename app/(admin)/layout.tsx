import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import AdminSignOutButton from "@/components/admin/AdminSignOutButton";
import { AdminBottomNav, AdminSidebarNav } from "@/components/admin/AdminNav";

// Admin area is a separate experience from the expense app: no expense bottom
// nav, no add-expense button, no recurring/offline background work. proxy.ts
// keeps admins out of the user pages and users out of these.
// Desktop (lg+): fixed left sidebar. Smaller screens: top bar + bottom tabs.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  // Defense in depth — proxy.ts already redirects non-admins away.
  if (!payload || payload.role !== "admin") redirect("/dashboard");

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-60 flex-col border-r border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-4">
        <p className="px-3 mb-6 text-base font-bold text-gray-900 dark:text-gray-100">Outlay Admin</p>
        <AdminSidebarNav />
        <div className="mt-auto px-3 pt-4 border-t border-gray-100 dark:border-gray-800">
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate mb-2" title={payload.email}>
            {payload.email}
          </p>
          <AdminSignOutButton />
        </div>
      </aside>

      <header className="lg:hidden sticky top-0 z-10 bg-white/90 dark:bg-gray-900/90 backdrop-blur border-b border-gray-100 dark:border-gray-800">
        <div className="px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Outlay Admin</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{payload.email}</p>
          </div>
          <AdminSignOutButton />
        </div>
      </header>

      <main className="lg:pl-60 pb-20 lg:pb-0">
        <div className="max-w-[1100px] mx-auto p-4 lg:p-8">{children}</div>
      </main>

      <AdminBottomNav />
    </div>
  );
}
