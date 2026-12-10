"use client";

import { useState } from "react";
import { adm } from "./styles";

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
      <div className="space-y-3">
        <div>
          <p className="text-sm font-medium text-adm-danger">Delete account</p>
          <p className="mt-0.5 text-xs text-adm-muted">Permanently removes the account and everything in it.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className={adm.buttonDangerQuiet}>
          Delete account…
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (matches) onDelete(typed.trim());
      }}
    >
      <p className="text-sm font-medium text-adm-danger">Delete this account permanently</p>
      <p className="text-xs text-adm-muted">
        Removes the account and all its expenses, categories, transactions, budgets and recurring items.
        This can&apos;t be undone. To block access but keep the data, use &quot;Disable account&quot; instead.
      </p>
      <label htmlFor="confirm-delete-email" className="block text-sm text-adm-ink">
        Type <span className="break-all font-semibold">{email}</span> to confirm
      </label>
      <input
        id="confirm-delete-email"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoComplete="off"
        className={`${adm.input} w-full`}
      />
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !matches} className={adm.buttonDanger}>
          Delete permanently
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setTyped("");
          }}
          className={adm.button}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
