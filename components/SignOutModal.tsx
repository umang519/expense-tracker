"use client";

import { getQueue } from "@/lib/offlineQueue";
import { adm } from "./admin/styles";
import { useSignOut } from "./useSignOut";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

/** The admin console's sign-out dialog; the app itself uses settings/SignOutSheet. */
export default function SignOutModal({ isOpen, onClose }: Props) {
  const { signOut, loading, error } = useSignOut();

  if (!isOpen) return null;

  // Read on open (not in state) — localStorage is client-only, and this
  // component only renders past the guard above once opened on the client.
  const pendingCount = getQueue().length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sign-out-title"
        className="relative z-10 w-full max-w-sm space-y-4 rounded-lg border border-adm-line bg-adm-surface p-6 shadow-xl"
      >
        <div>
          <h2 id="sign-out-title" className="text-base font-semibold text-adm-ink">Sign out?</h2>
          <p className="mt-1 text-sm text-adm-muted">You&apos;ll need your password to sign in again.</p>
        </div>

        {pendingCount > 0 && (
          <p className="rounded-md bg-adm-warn-soft px-3 py-2 text-sm text-adm-warn">
            {pendingCount} expense{pendingCount !== 1 ? "s" : ""} saved offline{" "}
            {pendingCount !== 1 ? "haven't" : "hasn't"} synced yet. We&apos;ll try to sync{" "}
            {pendingCount !== 1 ? "them" : "it"} first. If you&apos;re still offline, signing out loses{" "}
            {pendingCount !== 1 ? "them" : "it"}.
          </p>
        )}

        {error && <p role="alert" className="text-sm text-adm-danger">{error}</p>}

        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={loading} className={`${adm.button} flex-1`}>
            Cancel
          </button>
          <button type="button" onClick={signOut} disabled={loading} className={`${adm.buttonPrimary} flex-1`}>
            {loading ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </div>
    </div>
  );
}
