"use client";

import BottomSheet from "@/components/BottomSheet";
import { FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { useSignOut } from "@/components/useSignOut";
import { getQueue } from "@/lib/offlineQueue";

export default function SignOutSheet({ onClose }: { onClose: () => void }) {
  const { signOut, loading, error } = useSignOut();
  // Only rendered after a tap, so localStorage is always there to read.
  const unsynced = getQueue().length;
  const warning =
    unsynced === 1
      ? "1 expense added offline hasn't synced yet. We'll try to sync it first. If you're still offline, signing out loses it."
      : `${unsynced} expenses added offline haven't synced yet. We'll try to sync them first. If you're still offline, signing out loses them.`;

  return (
    <BottomSheet title="Sign out?" onClose={onClose}>
      <div className="space-y-4 pt-1">
        <p className="text-[15px] text-app-muted">You&apos;ll need your password to sign in again.</p>
        {unsynced > 0 && (
          <p className="rounded-2xl bg-app-warn-soft px-4 py-3 text-sm text-app-warn">
            {warning}
          </p>
        )}
        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
        <button type="button" onClick={signOut} disabled={loading} className={PRIMARY_BUTTON}>
          {loading ? "Signing out…" : "Sign out"}
        </button>
      </div>
    </BottomSheet>
  );
}
