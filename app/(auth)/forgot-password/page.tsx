"use client";

import { useState } from "react";
import Link from "next/link";
import AuthScreen, { AuthLink } from "@/components/auth/AuthScreen";
import RequestCodeForm from "@/components/auth/RequestCodeForm";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";
import { PRIMARY_BUTTON } from "@/components/fieldStyles";

type Step = "email" | "reset" | "done";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");

  if (step === "done") {
    return (
      <AuthScreen title="Password changed" intro="Sign in with your new password. Other devices are signed out within a day.">
        <Link href="/login" className={`flex items-center justify-center ${PRIMARY_BUTTON}`}>Sign in</Link>
      </AuthScreen>
    );
  }

  if (step === "reset") {
    return (
      // The server never says whether an account exists, so neither can this.
      <AuthScreen
        title="Choose a new password"
        intro={<>If <span className="break-all font-semibold text-app-hero-ink">{email}</span> has an account, we&apos;ve sent it a 6-digit code.</>}
      >
        <ResetPasswordForm email={email} onDone={() => setStep("done")} onBack={() => setStep("email")} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Forgot your password?" intro="We'll email you a code to set a new one.">
      <RequestCodeForm email={email} onEmailChange={setEmail} onSent={() => setStep("reset")} />
      <AuthLink question="Remembered it?" href="/login" label="Sign in" />
    </AuthScreen>
  );
}
