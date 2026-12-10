import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { IBM_Plex_Sans } from "next/font/google";
import { verifyJWT } from "@/lib/auth";
import AdminSignOutButton from "@/components/admin/AdminSignOutButton";
import { AdminBottomNav, AdminSidebarNav } from "@/components/admin/AdminNav";

// Loaded here, not in the root layout, so regular users never download it.
const adminFont = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], display: "swap" });

// Admin area is a separate experience from the expense app: no expense bottom
// nav, no add-expense button, no recurring/offline background work. proxy.ts
// keeps admins out of the user pages and users out of these.
// Desktop (lg+): fixed left sidebar. Smaller screens: top bar + bottom tabs.
// The sidebar and top bar share the page background, separated by a hairline.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const token = (await cookies()).get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  // Defense in depth — proxy.ts already redirects non-admins away.
  if (!payload || payload.role !== "admin") redirect("/dashboard");

  return (
    <div className={`${adminFont.className} admin-shell min-h-screen bg-adm-canvas text-adm-ink`}>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-adm-line bg-adm-canvas px-3 py-5 lg:flex">
        <Wordmark />
        <div className="mt-8">
          <AdminSidebarNav />
        </div>
        <div className="mt-auto space-y-3 border-t border-adm-line px-2 pt-4">
          <p className="truncate text-xs text-adm-muted" title={payload.email}>
            {payload.email}
          </p>
          <AdminSignOutButton className="w-full" />
        </div>
      </aside>

      <header className="sticky top-0 z-10 border-b border-adm-line bg-adm-canvas lg:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <Wordmark />
            <p className="sr-only">Signed in as {payload.email}</p>
          </div>
          <AdminSignOutButton />
        </div>
      </header>

      <main className="pb-20 lg:pb-0 lg:pl-60">
        <div className="mx-auto max-w-[1120px] px-4 py-6 lg:px-10 lg:py-10">{children}</div>
      </main>

      <AdminBottomNav />
    </div>
  );
}

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5 px-2">
      <Image src="/icon-192.png" alt="" width={28} height={28} className="rounded-md" />
      <span className="text-base font-semibold tracking-tight">Outlay</span>
      <span className="rounded border border-adm-line-strong px-1.5 py-px text-xs text-adm-muted">Admin</span>
    </div>
  );
}
