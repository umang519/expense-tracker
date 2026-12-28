"use client";

import { useSyncExternalStore } from "react";
import { getQueue, QUEUE_CHANGED_EVENT } from "@/lib/offlineQueue";

// navigator.onLine and the localStorage queue only exist in the browser. Read
// via useSyncExternalStore so the server (and the hydration pass) assume
// "online, nothing queued", then React switches to the real values without a
// hydration mismatch — a useState initializer would also run during SSR.
function subscribe(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  window.addEventListener(QUEUE_CHANGED_EVENT, callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
    window.removeEventListener(QUEUE_CHANGED_EVENT, callback);
  };
}

const getOnline = () => navigator.onLine;
const getPendingCount = () => getQueue().length;

function statusText(online: boolean, pendingCount: number): string | null {
  const expenses = `${pendingCount} expense${pendingCount === 1 ? "" : "s"}`;
  if (online) return pendingCount === 0 ? null : `Syncing ${expenses}…`;
  return pendingCount === 0 ? "You're offline" : `You're offline. ${expenses} will sync when you're back.`;
}

/** A strip above the header, in the page's flow so it never covers anything. */
export default function OfflineIndicator() {
  const online = useSyncExternalStore(subscribe, getOnline, () => true);
  const pendingCount = useSyncExternalStore(subscribe, getPendingCount, () => 0);
  const text = statusText(online, pendingCount);

  // Always rendered: screen readers only announce changes inside an existing status region.
  return (
    <div role="status" className="sticky top-0 z-30">
      {text && (
        <p className="bg-app-hero-control px-4 py-2 text-center text-[13px] font-medium text-app-hero-ink">{text}</p>
      )}
    </div>
  );
}
