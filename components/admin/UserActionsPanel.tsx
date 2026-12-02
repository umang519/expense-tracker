"use client";

import { useState } from "react";
import { useAdminAction } from "./useAdminAction";
import PasswordPrompt from "./PasswordPrompt";
import DeleteUserSection from "./DeleteUserSection";

interface Props {
  userId: string;
  email: string;
  isDisabled: boolean;
  isEmailVerified: boolean;
  activeSessions: number;
}

const buttonClass =
  "rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 disabled:opacity-50";

export default function UserActionsPanel({ userId, email, isDisabled, isEmailVerified, activeSessions }: Props) {
  const { state, execute, confirmPassword, cancelPassword } = useAdminAction();
  const [showDisableForm, setShowDisableForm] = useState(false);
  const base = `/api/admin/users/${userId}`;

  function run(path: string, confirmText: string, body?: unknown) {
    if (!window.confirm(confirmText)) return;
    void execute({ path: `${base}/${path}`, body });
  }

  return (
    <section className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-4 lg:p-6">
      <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Actions</h2>

      <div className="flex flex-wrap gap-2">
        {isDisabled ? (
          <button type="button" disabled={state.busy} className={buttonClass}
            onClick={() => run("enable", "Re-enable this account? The user will be able to sign in again.")}>
            Re-enable account
          </button>
        ) : (
          <button type="button" disabled={state.busy}
            className="rounded-lg border border-red-200 dark:border-red-900 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 disabled:opacity-50"
            onClick={() => setShowDisableForm((v) => !v)}>
            Disable account…
          </button>
        )}
        <button type="button" disabled={state.busy || activeSessions === 0} className={buttonClass}
          title={activeSessions === 0 ? "No remembered sessions" : undefined}
          onClick={() => run("revoke-sessions", `Sign this user out of ${activeSessions} remembered session(s)?`)}>
          Sign out everywhere
        </button>
        {!isEmailVerified && (
          <>
            <button type="button" disabled={state.busy} className={buttonClass}
              onClick={() => run("resend-verification", "Email a new verification code to this user?")}>
              Resend verification code
            </button>
            <button type="button" disabled={state.busy} className={buttonClass}
              onClick={() => run("verify-email", "Mark this email as verified without a code? Only do this if you've confirmed the user owns it.")}>
              Mark email verified
            </button>
          </>
        )}
      </div>

      {showDisableForm && !isDisabled && (
        <DisableForm busy={state.busy} onCancel={() => setShowDisableForm(false)}
          onSubmit={(reason) => { setShowDisableForm(false); void execute({ path: `${base}/disable`, body: { reason } }); }} />
      )}

      <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-800">
        <DeleteUserSection email={email} busy={state.busy}
          onDelete={(confirmEmail) => void execute({ path: base, method: "DELETE", body: { confirmEmail }, redirectTo: "/admin/users" })} />
      </div>

      {state.needsPassword && (
        <PasswordPrompt busy={state.busy} error={state.error} onSubmit={confirmPassword} onCancel={cancelPassword} />
      )}
      {!state.needsPassword && state.error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      {state.message && <p role="status" className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">{state.message}</p>}
    </section>
  );
}

function DisableForm({ busy, onSubmit, onCancel }: { busy: boolean; onSubmit: (reason: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const tooShort = reason.trim().length < 5;

  return (
    <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); if (!tooShort) onSubmit(reason.trim()); }}>
      <label htmlFor="disable-reason" className="block text-sm text-gray-700 dark:text-gray-300">
        Reason (sent to the user by email)
      </label>
      <textarea id="disable-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} rows={3}
        className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100" />
      <p className="text-xs text-gray-500 dark:text-gray-400">
        Disabling signs the user out everywhere and blocks sign-in. Their data is kept.
      </p>
      <div className="flex gap-2">
        <button type="submit" disabled={busy || tooShort}
          className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Disable account
        </button>
        <button type="button" onClick={onCancel} className={buttonClass}>Cancel</button>
      </div>
    </form>
  );
}
