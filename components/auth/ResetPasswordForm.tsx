"use client";

import { useState, type FormEvent } from "react";
import CodeInput, { CODE_LENGTH } from "@/components/CodeInput";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import PasswordInput from "@/components/PasswordInput";
import { sendJson } from "@/lib/api-request";
import { MIN_PASSWORD_LENGTH } from "@/lib/passwordRules";
import { useSubmit } from "./useSubmit";

interface Props {
  email: string;
  onDone: () => void;
  onBack: () => void;
}

export default function ResetPasswordForm({ email, onDone, onBack }: Props) {
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const { pending, error, setError, run } = useSubmit();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setError(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    run(async () => {
      await sendJson("POST", "/api/auth/reset-password", { email, otp: code, newPassword: password });
      onDone();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="code" className={FIELD_LABEL}>Code</label>
        <CodeInput id="code" value={code} onChange={setCode} />
      </div>
      <div>
        <label htmlFor="new-password" className={FIELD_LABEL}>
          New password (at least {MIN_PASSWORD_LENGTH} characters)
        </label>
        <PasswordInput
          id="new-password"
          required
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={FIELD}
        />
      </div>
      {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
      <button type="submit" disabled={pending || code.length !== CODE_LENGTH} className={PRIMARY_BUTTON}>
        {pending ? "Saving…" : "Change password"}
      </button>
      <button type="button" onClick={onBack} disabled={pending} className="h-11 w-full text-sm font-semibold text-app-accent">
        Use a different email
      </button>
    </form>
  );
}
