"use client";

import type { FormEvent } from "react";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { sendJson } from "@/lib/api-request";
import { useSubmit } from "./useSubmit";

interface Props {
  email: string;
  onEmailChange: (email: string) => void;
  onSent: () => void;
}

export default function RequestCodeForm({ email, onEmailChange, onSent }: Props) {
  const { pending, error, run } = useSubmit();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    run(async () => {
      await sendJson("POST", "/api/auth/forgot-password", { email });
      onSent();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className={FIELD_LABEL}>Email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          placeholder="you@example.com"
          className={FIELD}
        />
      </div>
      {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
      <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
        {pending ? "Sending…" : "Send code"}
      </button>
    </form>
  );
}
