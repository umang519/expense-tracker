"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthScreen, { AuthLink } from "@/components/auth/AuthScreen";
import { useSubmit } from "@/components/auth/useSubmit";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import PasswordInput from "@/components/PasswordInput";
import { EMAIL_NOT_VERIFIED_CODE } from "@/lib/accountStatus";
import { RequestError, sendJson } from "@/lib/api-request";
import { clearCachedUserData } from "@/lib/clientSession";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const { pending, error, run } = useSubmit();

  async function signIn() {
    const address = email.trim();
    try {
      await sendJson("POST", "/api/auth/login", { email: address, password, rememberMe });
    } catch (err) {
      if (!(err instanceof RequestError) || err.code !== EMAIL_NOT_VERIFIED_CODE) throw err;
      router.push(`/verify-email?email=${encodeURIComponent(address)}`);
      return;
    }
    // A previous user's session may have just expired (no explicit sign-out),
    // leaving their pages/API responses in the service worker cache.
    await clearCachedUserData();
    router.push("/dashboard");
    router.refresh();
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    run(signIn, { leaves: true });
  }

  return (
    <AuthScreen title="Welcome back" intro="Sign in to see how your month is going.">
      <form onSubmit={handleSubmit} className="space-y-4">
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
          <label htmlFor="password" className={FIELD_LABEL}>Password</label>
          <PasswordInput
            id="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={FIELD}
          />
        </div>

        <div className="flex items-center justify-between">
          <label className="flex min-h-11 cursor-pointer select-none items-center gap-2.5 text-sm text-app-ink">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-5 w-5 accent-app-accent-fill"
            />
            Keep me signed in
          </label>
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-sm font-semibold text-app-accent">
            Forgot password?
          </Link>
        </div>

        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
        <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <AuthLink question="New to Outlay?" href="/register" label="Create an account" />
    </AuthScreen>
  );
}
