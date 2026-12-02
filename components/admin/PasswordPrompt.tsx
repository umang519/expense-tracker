"use client";

import { useState } from "react";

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
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onCancel} />
      <form
        className="relative z-10 w-full max-w-sm rounded-2xl bg-white dark:bg-gray-900 p-6 shadow-xl space-y-3"
        onSubmit={(e) => { e.preventDefault(); if (password) onSubmit(password); }}
      >
        <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100">Confirm your password</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Admin actions need a password check every 15 minutes.
        </p>
        <input
          type="password"
          autoComplete="current-password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-label="Password"
          className="w-full rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100"
        />
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} disabled={busy}
            className="flex-1 rounded-lg border border-gray-200 dark:border-gray-700 py-2 text-sm text-gray-700 dark:text-gray-300">
            Cancel
          </button>
          <button type="submit" disabled={busy || !password}
            className="flex-1 rounded-lg bg-violet-600 hover:bg-violet-700 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? "Checking…" : "Confirm"}
          </button>
        </div>
      </form>
    </div>
  );
}
