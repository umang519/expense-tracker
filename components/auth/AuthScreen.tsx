import Link from "next/link";
import type { ReactNode } from "react";
import HeroHeader from "@/components/HeroHeader";

interface Props {
  title: string;
  intro: ReactNode;
  children: ReactNode;
}

/** Shared frame of the signed-out screens: violet header with the title, form below. */
export default function AuthScreen({ title, intro, children }: Props) {
  return (
    <main className="min-h-screen bg-app-canvas">
      <HeroHeader>
        <Link href="/" className="inline-flex min-h-11 items-center text-base font-semibold">Outlay</Link>
        <h1 className="mt-6 text-3xl font-semibold tracking-[-0.02em]">{title}</h1>
        <p className="mt-1.5 pb-2 text-[15px] leading-snug text-app-hero-muted">{intro}</p>
      </HeroHeader>
      <div className="mx-auto max-w-lg px-6 pb-10 pt-6">{children}</div>
    </main>
  );
}

/** The line under the form that leads to the other screens. */
export function AuthLink({ question, href, label }: { question: string; href: string; label: string }) {
  return (
    <p className="mt-4 text-center text-sm text-app-muted">
      {question}{" "}
      <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-app-accent">{label}</Link>
    </p>
  );
}
