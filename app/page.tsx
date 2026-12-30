import { cookies, headers } from "next/headers";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import AuthedHomeRedirect from "@/components/AuthedHomeRedirect";
import { PRIMARY_BUTTON } from "@/components/fieldStyles";
import FeatureExamples from "@/components/landing/FeatureExamples";
import LandingHero from "@/components/landing/LandingHero";
import SiteLinks from "@/components/SiteLinks";
import { verifyJWT } from "@/lib/auth";
import { detectInstallPlatform } from "@/lib/installPlatform";

const FACTS = [
  "Add expenses with no signal, and they sync when you're back online",
  "Installs on your phone straight from the browser",
  "Exports a month or a year as a spreadsheet file",
  "Free and open source, with no ads",
];

export default async function RootPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  // Deliberately not next/navigation's redirect() here: this route is the
  // PWA's start_url, and redirect() would send an HTTP redirect on the very
  // first request — the crash-on-launch case AuthedHomeRedirect exists to
  // avoid. See its comment for the full story.
  if (token && (await verifyJWT(token))) {
    return <AppShell><AuthedHomeRedirect /></AppShell>;
  }

  // Known on the server, so the button is there from the start and nothing jumps.
  // Only iPads look like Macs here; InstallButton spots them in the browser.
  const installPlatform = detectInstallPlatform((await headers()).get("user-agent") ?? "");

  return (
    <AppShell>
      <main className="min-h-screen bg-app-canvas">
        <LandingHero installPlatform={installPlatform} />
        <div className="mx-auto max-w-lg px-6 pb-10 pt-12 lg:max-w-5xl lg:pt-20">
          <FeatureExamples />

          <ul className="mt-14 space-y-3 border-t border-app-line pt-8 text-[15px] text-app-ink lg:grid lg:grid-cols-2 lg:gap-x-12 lg:gap-y-3 lg:space-y-0">
            {FACTS.map((fact) => <li key={fact}>{fact}</li>)}
          </ul>

          <Link href="/register" className={`mt-10 flex items-center justify-center lg:max-w-64 ${PRIMARY_BUTTON}`}>
            Create a free account
          </Link>
          <footer className="mt-8"><SiteLinks /></footer>
        </div>
      </main>
    </AppShell>
  );
}
