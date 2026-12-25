import type { ReactNode } from "react";

/** The violet panel that opens the dashboard, month and reports screens. */
export default function HeroHeader({ children }: { children: ReactNode }) {
  return (
    <header className="rounded-b-[28px] bg-app-hero text-app-hero-ink">
      <div className="mx-auto max-w-lg px-6 pb-5 pt-4">{children}</div>
    </header>
  );
}
