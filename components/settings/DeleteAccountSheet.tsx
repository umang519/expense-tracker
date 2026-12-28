"use client";

import { useCallback, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import BottomSheet from "@/components/BottomSheet";
import { FIELD, FORM_ERROR } from "@/components/fieldStyles";
import { sendJson } from "@/lib/api-request";
import { clearLocalUserState } from "@/lib/clientSession";

const CONFIRM_WORD = "DELETE";

export default function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const remove = useMutation({
    mutationFn: () => sendJson("DELETE", "/api/auth/me"),
    onSuccess: async () => {
      // Account is gone — anything still queued offline has nowhere to go.
      await clearLocalUserState();
      router.push("/login");
      router.refresh();
    },
  });
  // Stays busy after success too, until the login page replaces this one.
  const busy = remove.isPending || remove.isSuccess;
  const close = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (typed === CONFIRM_WORD) remove.mutate();
  }

  return (
    <BottomSheet title="Delete your account?" onClose={close}>
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        <p className="text-[15px] text-app-muted">
          This deletes your expenses, categories, transactions, budgets and recurring expenses for good. Nobody can
          bring them back.
        </p>
        <div>
          <label htmlFor="delete-confirm" className="mb-1 block text-[13px] text-app-muted">
            Type <span className="font-semibold text-app-danger">{CONFIRM_WORD}</span> to confirm
          </label>
          <input
            id="delete-confirm"
            type="text"
            autoCapitalize="characters"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            disabled={busy}
            className={FIELD}
          />
        </div>
        {remove.error && <p role="alert" className={FORM_ERROR}>{remove.error.message}</p>}
        <button
          type="submit"
          disabled={typed !== CONFIRM_WORD || busy}
          className="h-[3.25rem] w-full rounded-2xl bg-app-danger-fill text-[15px] font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Deleting…" : "Delete account"}
        </button>
      </form>
    </BottomSheet>
  );
}
