"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import AppShell from "@/components/AppShell";
import { PRIMARY_BUTTON } from "@/components/fieldStyles";
import { applyTheme, getStoredTheme } from "@/lib/theme";
import "./globals.css";

// Replaces the root layout entirely when an error escapes every other
// boundary, so it must render its own <html>/<body> per the App Router
// global-error contract.
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  // The root layout's theme script is gone along with the layout.
  useEffect(() => applyTheme(getStoredTheme()), []);

  return (
    <html lang="en">
      <body className="antialiased">
        <AppShell>
          <main className="flex min-h-dvh flex-col items-center justify-center bg-app-canvas px-6 text-center text-app-ink">
            <h1 className="text-2xl font-semibold tracking-[-0.02em]">Outlay stopped working</h1>
            <p className="mb-8 mt-2 text-[15px] text-app-muted">
              The error has been reported. Reloading usually fixes it.
            </p>
            <button type="button" onClick={() => window.location.reload()} className={`${PRIMARY_BUTTON} max-w-xs`}>
              Reload
            </button>
          </main>
        </AppShell>
      </body>
    </html>
  );
}
