"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { clearLocalUserState } from "@/lib/clientSession";
import { flushQueue } from "@/lib/offlineQueue";

/** Signs out on the server, then clears this device. Shared by the app's and the admin's sign-out dialogs. */
export function useSignOut() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setLoading(true);
    setError(null);
    // Sync offline-queued expenses while this user's session still exists —
    // after logout they'd either be lost or sync into the next account.
    if (navigator.onLine) await flushQueue();
    // The session cookies are httpOnly, so only the server can clear them.
    // If that call fails, the user is still signed in — say so instead of
    // pretending it worked.
    const res = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!res?.ok) {
      setError("Couldn't sign out. Check your connection and try again.");
      setLoading(false);
      return;
    }
    await clearLocalUserState();
    router.push("/login");
    router.refresh();
  }

  return { signOut, loading, error };
}
