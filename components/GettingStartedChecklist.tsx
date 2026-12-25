"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";

const STORAGE_KEY = "gettingStartedDismissed";
const listeners = new Set<() => void>();

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  return () => listeners.delete(callback);
}

function getSnapshot(): boolean {
  return localStorage.getItem(STORAGE_KEY) === "1";
}

// Server can't know localStorage — assume not-dismissed there. It's discarded
// on hydration in favor of the real client snapshot, same as ThemeToggle.
function getServerSnapshot(): boolean {
  return false;
}

function dismiss() {
  localStorage.setItem(STORAGE_KEY, "1");
  listeners.forEach((cb) => cb());
}

export default function GettingStartedChecklist() {
  const dismissed = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (dismissed) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-sm font-semibold text-app-ink">Getting started</h2>
        <button
          onClick={dismiss}
          aria-label="Dismiss"
          className="-mr-3 flex h-11 w-11 items-center justify-center text-xl leading-none text-app-muted"
        >
          ×
        </button>
      </div>
      <div className="space-y-2">
        <Link
          href="/categories"
          className="flex items-center justify-between min-h-12 px-4 rounded-2xl bg-app-field"
        >
          <span className="text-sm text-app-ink">Set a monthly budget</span>
          <span className="text-app-muted text-lg">›</span>
        </Link>
        <Link
          href="/settings"
          className="flex items-center justify-between min-h-12 px-4 rounded-2xl bg-app-field"
        >
          <span className="text-sm text-app-ink">Turn on daily reminders</span>
          <span className="text-app-muted text-lg">›</span>
        </Link>
      </div>
    </div>
  );
}
