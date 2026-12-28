"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import CodeInput, { CODE_LENGTH } from "@/components/CodeInput";
import { FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import { sendJson } from "@/lib/api-request";
import { clearCachedUserData } from "@/lib/clientSession";
import AuthScreen, { AuthLink } from "./AuthScreen";
import { useSubmit } from "./useSubmit";

// The server refuses another code within a minute of the last one.
const RESEND_WAIT_SECONDS = 60;

export default function VerifyEmailForm({ email }: { email: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  // Starts counting straight away: registering has just sent the first code.
  const [wait, setWait] = useState(RESEND_WAIT_SECONDS);
  const verify = useSubmit();
  const resend = useSubmit();
  const error = verify.error || resend.error;

  useEffect(() => {
    if (wait === 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    resend.setError("");
    verify.run(
      async () => {
        await sendJson("POST", "/api/auth/verify-email", { email, otp: code });
        // New account signing in — see login page.
        await clearCachedUserData();
        router.push("/dashboard");
        router.refresh();
      },
      { leaves: true }
    );
  }

  function handleResend() {
    verify.setError("");
    resend.run(async () => {
      await sendJson("POST", "/api/auth/resend-verification", { email });
      setCode("");
      setWait(RESEND_WAIT_SECONDS);
    });
  }

  return (
    <AuthScreen
      title="Check your email"
      intro={<>We sent a 6-digit code to <span className="break-all font-semibold text-app-hero-ink">{email}</span></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="code" className={FIELD_LABEL}>Code</label>
          <CodeInput id="code" value={code} onChange={setCode} />
        </div>
        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
        <button type="submit" disabled={verify.pending || code.length !== CODE_LENGTH} className={PRIMARY_BUTTON}>
          {verify.pending ? "Checking…" : "Verify email"}
        </button>
        <button
          type="button"
          onClick={handleResend}
          disabled={wait > 0 || resend.pending}
          className="h-11 w-full text-sm font-semibold text-app-accent disabled:font-medium disabled:text-app-muted"
        >
          {resend.pending ? "Sending…" : wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
        </button>
      </form>
      <AuthLink question="Wrong address?" href="/register" label="Start again" />
    </AuthScreen>
  );
}
