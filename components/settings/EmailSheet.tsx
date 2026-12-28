"use client";

import { useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { useConfirmEmailChange, useRequestEmailChange } from "./useAccount";

const CODE_LENGTH = 6;

interface Props {
  currentEmail: string;
  onClose: () => void;
  onSaved: () => void;
}

/** Changes the email in two steps: the new address, then the code sent to it. */
export default function EmailSheet({ currentEmail, onClose, onSaved }: Props) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const request = useRequestEmailChange(() => setCodeSent(true));
  const confirm = useConfirmEmailChange(onSaved);
  const pending = request.isPending || confirm.isPending;
  const error = codeSent ? confirm.error : request.error;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (codeSent) confirm.mutate(code);
    else request.mutate(email.trim());
  }

  function startOver() {
    setCodeSent(false);
    setCode("");
    confirm.reset();
  }

  return (
    <BottomSheet title="Change email" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        {codeSent ? (
          <div>
            <label htmlFor="email-code" className="mb-2 block text-[15px] text-app-muted">
              Enter the 6-digit code we sent to <span className="break-all font-semibold text-app-ink">{email.trim()}</span>
            </label>
            <input
              key="code"
              id="email-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={CODE_LENGTH}
              autoFocus
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
              className={`${FIELD} text-center text-xl tracking-[0.4em] tabular-nums`}
            />
          </div>
        ) : (
          <>
            <p className="text-[15px] text-app-muted">
              You sign in with <span className="break-all font-semibold text-app-ink">{currentEmail}</span>. We&apos;ll
              send a code to the new address to check it&apos;s yours.
            </p>
            <div>
              <label htmlFor="new-email" className={FIELD_LABEL}>New email</label>
              <input
                key="email"
                id="new-email"
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={FIELD}
              />
            </div>
          </>
        )}

        {error && <p role="alert" className={FORM_ERROR}>{error.message}</p>}
        <button
          type="submit"
          disabled={pending || (codeSent && code.length !== CODE_LENGTH)}
          className={PRIMARY_BUTTON}
        >
          {codeSent ? (pending ? "Checking…" : "Change email") : pending ? "Sending…" : "Send code"}
        </button>
        {codeSent && (
          <button type="button" onClick={startOver} disabled={pending} className="h-11 w-full text-sm font-semibold text-app-accent disabled:opacity-60">
            Use a different email or resend
          </button>
        )}
      </form>
    </BottomSheet>
  );
}
