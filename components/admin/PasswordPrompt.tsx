"use client";

import { useState } from "react";
import { adm } from "./styles";

interface Props {
  busy: boolean;
  error: string | null;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

/** Asks the admin to confirm their password before a sensitive action. */
export default function PasswordPrompt({ busy, error, onSubmit, onCancel }: Props) {
  const [password, setPassword] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onCancel} />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="password-prompt-title"
        className="relative z-10 w-full max-w-sm space-y-4 rounded-lg border border-adm-line bg-adm-surface p-6 shadow-xl"
        onSubmit={(e) => {
          e.preventDefault();
          if (password) onSubmit(password);
        }}
      >
        <div>
          <h2 id="password-prompt-title" className="text-base font-semibold text-adm-ink">
            Confirm your password
          </h2>
          <p className="mt-1 text-sm text-adm-muted">Admin actions need a password check every 15 minutes.</p>
        </div>
        <input
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label="Password"
          className={`${adm.input} w-full`}
        />
        {error && (
          <p role="alert" className="text-sm text-adm-danger">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className={`${adm.button} flex-1`}>
            Cancel
          </button>
          <button type="submit" disabled={busy || !password} className={`${adm.buttonPrimary} flex-1`}>
            {busy ? "Checking…" : "Confirm"}
          </button>
        </div>
      </form>
    </div>
  );
}
