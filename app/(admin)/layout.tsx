import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import AdminSignOutButton from "@/components/admin/AdminSignOutButton";

// Admin area is a separate experience from the expense app: no bottom nav,
// no add-expense button, no recurring/offline background work. proxy.ts keeps
// admins out of the user pages and users out of these.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  // Defense in depth — proxy.ts already redirects non-admins away.
  if (!payload || payload.role !== "admin") redirect("/dashboard");

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <header className="sticky top-0 z-10 bg-white/90 dark:bg-gray-900/90 backdrop-blur border-b border-gray-100 dark:border-gray-800">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900 dark:text-gray-100">Outlay Admin</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{payload.email}</p>
          </div>
          <AdminSignOutButton />
        </div>
      </header>
      <main className="max-w-3xl mx-auto p-4">{children}</main>
    </div>
  );
}
