"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AuthScreen, { AuthLink } from "@/components/auth/AuthScreen";
import { useSubmit } from "@/components/auth/useSubmit";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import PasswordInput from "@/components/PasswordInput";
import { sendJson } from "@/lib/api-request";
import { MIN_PASSWORD_LENGTH } from "@/lib/passwordRules";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { pending, error, setError, run } = useSubmit();

  async function createAccount() {
    const created = await sendJson<{ email: string }>("POST", "/api/auth/register", {
      email: email.trim(),
      password,
      name: name.trim() || undefined,
    });
    router.push(`/verify-email?email=${encodeURIComponent(created.email)}`);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_PASSWORD_LENGTH) {
      return setError(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);
    }
    run(createAccount, { leaves: true });
  }

  return (
    <AuthScreen title="Create your account" intro="It's free. We'll email you a code to check the address is yours.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className={FIELD_LABEL}>Name (optional)</label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor="email" className={FIELD_LABEL}>Email</label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={FIELD}
          />
        </div>
        <div>
          <label htmlFor="password" className={FIELD_LABEL}>Password (at least {MIN_PASSWORD_LENGTH} characters)</label>
          <PasswordInput
            id="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={FIELD}
          />
        </div>

        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
        <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? "Creating account…" : "Create account"}
        </button>
        <p className="text-center text-[13px] text-app-muted">
          By creating an account you agree to the{" "}
          <a href="/terms" className="font-semibold text-app-accent">terms</a> and{" "}
          <a href="/privacy" className="font-semibold text-app-accent">privacy policy</a>.
        </p>
      </form>
      <AuthLink question="Already have an account?" href="/login" label="Sign in" />
    </AuthScreen>
  );
}
