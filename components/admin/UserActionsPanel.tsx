"use client";

import { useState } from "react";
import { useAdminAction } from "./useAdminAction";
import PasswordPrompt from "./PasswordPrompt";
import DeleteUserSection from "./DeleteUserSection";
import { ChevronRightIcon } from "./AdminIcons";
import { adm } from "./styles";

interface Props {
  userId: string;
  email: string;
  isDisabled: boolean;
  isEmailVerified: boolean;
  activeSessions: number;
}

export default function UserActionsPanel({ userId, email, isDisabled, isEmailVerified, activeSessions }: Props) {
  const { state, execute, confirmPassword, cancelPassword } = useAdminAction();
  const [showDisableForm, setShowDisableForm] = useState(false);
  const base = `/api/admin/users/${userId}`;

  function run(path: string, confirmText: string, body?: unknown) {
    if (!window.confirm(confirmText)) return;
    void execute({ path: `${base}/${path}`, body });
  }

  return (
    <section className={`${adm.panel} overflow-hidden`}>
      <h2 className={`${adm.sectionTitle} px-4 py-3`}>Actions</h2>

      <ul className="divide-y divide-adm-line border-t border-adm-line">
        <li>
          {isDisabled ? (
            <ActionRow
              label="Re-enable account"
              hint="Lets the user sign in again."
              disabled={state.busy}
              onClick={() => run("enable", "Re-enable this account? The user will be able to sign in again.")}
            />
          ) : (
            <ActionRow
              label="Disable account…"
              hint="Blocks sign-in and signs the user out everywhere. Their data is kept."
              tone="danger"
              disabled={state.busy}
              onClick={() => setShowDisableForm((v) => !v)}
            />
          )}
          {showDisableForm && !isDisabled && (
            <DisableForm
              busy={state.busy}
              onCancel={() => setShowDisableForm(false)}
              onSubmit={(reason) => {
                setShowDisableForm(false);
                void execute({ path: `${base}/disable`, body: { reason } });
              }}
            />
          )}
        </li>
        <li>
          <ActionRow
            label="Sign out everywhere"
            hint={activeSessions === 0 ? "No remembered sessions." : `Ends ${activeSessions} remembered session(s).`}
            disabled={state.busy || activeSessions === 0}
            onClick={() => run("revoke-sessions", `Sign this user out of ${activeSessions} remembered session(s)?`)}
          />
        </li>
        {!isEmailVerified && (
          <>
            <li>
              <ActionRow
                label="Resend verification code"
                hint="Emails the user a new code."
                disabled={state.busy}
                onClick={() => run("resend-verification", "Email a new verification code to this user?")}
              />
            </li>
            <li>
              <ActionRow
                label="Mark email verified"
                hint="Skips the code. Only use it once you've confirmed the user owns the address."
                disabled={state.busy}
                onClick={() =>
                  run("verify-email", "Mark this email as verified without a code? Only do this if you've confirmed the user owns it.")
                }
              />
            </li>
          </>
        )}
      </ul>

      <div className="border-t border-adm-line p-4">
        <DeleteUserSection
          email={email}
          busy={state.busy}
          onDelete={(confirmEmail) =>
            void execute({ path: base, method: "DELETE", body: { confirmEmail }, redirectTo: "/admin/users" })
          }
        />
      </div>

      {state.needsPassword && (
        <PasswordPrompt busy={state.busy} error={state.error} onSubmit={confirmPassword} onCancel={cancelPassword} />
      )}
      {!state.needsPassword && state.error && (
        <p role="alert" className="border-t border-adm-line bg-adm-danger-soft px-4 py-3 text-sm text-adm-danger">
          {state.error}
        </p>
      )}
      {state.message && (
        <p role="status" className="border-t border-adm-line bg-adm-ok-soft px-4 py-3 text-sm text-adm-ok">
          {state.message}
        </p>
      )}
    </section>
  );
}

interface ActionRowProps {
  label: string;
  hint: string;
  disabled: boolean;
  onClick: () => void;
  tone?: "default" | "danger";
}

function ActionRow({ label, hint, disabled, onClick, tone = "default" }: ActionRowProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-adm-sunken disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-adm-accent`}
    >
      <span className="min-w-0">
        <span className={`block text-sm font-medium ${tone === "danger" ? "text-adm-danger" : "text-adm-ink"}`}>{label}</span>
        <span className="mt-0.5 block text-xs text-adm-muted">{hint}</span>
      </span>
      <ChevronRightIcon className="shrink-0 text-adm-muted" />
    </button>
  );
}

function DisableForm({ busy, onSubmit, onCancel }: { busy: boolean; onSubmit: (reason: string) => void; onCancel: () => void }) {
  const [reason, setReason] = useState("");
  const tooShort = reason.trim().length < 5;

  return (
    <form
      className="space-y-3 bg-adm-sunken px-4 py-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!tooShort) onSubmit(reason.trim());
      }}
    >
      <label htmlFor="disable-reason" className="block text-sm font-medium text-adm-ink">
        Reason (emailed to the user)
      </label>
      <textarea
        id="disable-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        rows={3}
        className={`${adm.input} w-full`}
      />
      <p className="text-xs text-adm-muted">At least 5 characters. The user sees this text in the email.</p>
      <div className="flex gap-2">
        <button type="submit" disabled={busy || tooShort} className={adm.buttonDanger}>
          Disable account
        </button>
        <button type="button" onClick={onCancel} className={adm.button}>
          Cancel
        </button>
      </div>
    </form>
  );
}
