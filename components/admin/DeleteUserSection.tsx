"use client";

import { useState } from "react";

interface Props {
  email: string;
  busy: boolean;
  onDelete: (confirmEmail: string) => void;
}

/**
 * Permanent delete, behind typing the account's email. The server checks the
 * same match, so this is UX — the real guard is in deleteUserByAdmin().
 */
export default function DeleteUserSection({ email, busy, onDelete }: Props) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline">
        Delete account permanently…
      </button>
    );
  }

  return (
    <form
      className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/50 dark:bg-red-500/5 p-4 space-y-2"
      onSubmit={(e) => { e.preventDefault(); if (matches) onDelete(typed.trim()); }}
    >
      <p className="text-sm font-semibold text-red-700 dark:text-red-300">Delete this account permanently</p>
      <p className="text-xs text-red-700/80 dark:text-red-300/80">
        Removes the account and all its expenses, categories, transactions, budgets and recurring items.
        This can&apos;t be undone. To disable access but keep the data, use &quot;Disable account&quot; instead.
      </p>
      <label htmlFor="confirm-delete-email" className="block text-xs text-gray-700 dark:text-gray-300">
        Type <span className="font-mono font-semibold">{email}</span> to confirm
      </label>
      <input id="confirm-delete-email" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off"
        className="w-full rounded-lg border border-red-200 dark:border-red-900 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-gray-100" />
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !matches}
          className="rounded-lg bg-red-600 hover:bg-red-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Delete permanently
        </button>
        <button type="button" onClick={() => { setOpen(false); setTyped(""); }}
          className="rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm text-gray-700 dark:text-gray-300">
          Cancel
        </button>
      </div>
    </form>
  );
}
