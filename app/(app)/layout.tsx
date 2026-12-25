import { cookies } from "next/headers";
import { Manrope } from "next/font/google";
import { redirect } from "next/navigation";
import { verifyJWT } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import QueryProvider from "@/components/QueryProvider";
import { CurrencyProvider } from "@/components/CurrencyProvider";
import BottomNav from "@/components/BottomNav";
import RecurringAutoGenerate from "@/components/RecurringAutoGenerate";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import OfflineIndicator from "@/components/OfflineIndicator";
import OfflineSyncProvider from "@/components/OfflineSyncProvider";

// latin-ext carries the ₹ glyph, which is on every screen.
const manrope = Manrope({ subsets: ["latin", "latin-ext"], variable: "--font-manrope" });

// Client pages (categories, transactions) and the global add-expense sheet
// can't read the user server-side themselves, so the display currency is
// resolved here once and shared via context. Pages handle the auth redirect.
// The same read also catches accounts disabled (or deleted) after their
// access token was issued — see /api/auth/session-ended.
async function getSessionCurrency(): Promise<string> {
  const token = (await cookies()).get("token")?.value ?? "";
  const payload = await verifyJWT(token);
  if (!payload) return "INR";
  await connectDB();
  const user = await User.findById(payload.sub).select("currency disabledAt").lean();
  if (!user || user.disabledAt) redirect("/api/auth/session-ended");
  return user.currency ?? "INR";
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const currency = await getSessionCurrency();

  return (
    <QueryProvider>
      <CurrencyProvider currency={currency}>
        <div className={`app-shell font-app ${manrope.variable}`}>
          <ServiceWorkerRegister />
          <RecurringAutoGenerate />
          <OfflineIndicator />
          <OfflineSyncProvider />
          <div className="bg-app-canvas pb-[calc(4.5rem+env(safe-area-inset-bottom))]">{children}</div>
          <BottomNav />
        </div>
      </CurrencyProvider>
    </QueryProvider>
  );
}
