import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import HeroBackLink from "@/components/HeroBackLink";
import HeroHeader from "@/components/HeroHeader";
import SiteLinks from "@/components/SiteLinks";

interface Props {
  title: string;
  updated: string;
  children: ReactNode;
}

export default function LegalPageLayout({ title, updated, children }: Props) {
  return (
    <AppShell>
      <main className="min-h-screen bg-app-canvas">
        <HeroHeader>
          <div className="flex min-h-11 items-center">
            <HeroBackLink href="/" label="Back to Outlay" />
            <p className="text-base font-semibold">Outlay</p>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="mt-1 pb-2 text-[15px] text-app-hero-muted">Last updated {updated}</p>
        </HeroHeader>
        <div className="mx-auto max-w-lg px-6 pb-10 pt-6">
          <div className="space-y-4 text-[15px] leading-relaxed text-app-ink [&_a]:font-semibold [&_a]:text-app-accent [&_h2]:pt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
            {children}
          </div>
          <footer className="mt-10 border-t border-app-line pt-4"><SiteLinks /></footer>
        </div>
      </main>
    </AppShell>
  );
}
