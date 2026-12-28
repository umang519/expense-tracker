import type { Metadata } from "next";
import Link from "next/link";
import LegalPageLayout from "@/components/LegalPageLayout";
import { SUPPORT_EMAIL } from "@/lib/siteLinks";

export const metadata: Metadata = {
  title: "Delete your account — Outlay",
  description: "How to delete your Outlay account and everything in it.",
};

// Google Play requires a public page like this one, usable without the app.
export default function DeleteAccountPage() {
  return (
    <LegalPageLayout title="Delete your account" updated="28 December 2026">
      <p>You can delete your Outlay account yourself, in the app or in any browser. It happens straight away.</p>
      <ol>
        <li><Link href="/login">Sign in to Outlay</Link>.</li>
        <li>Open <Link href="/settings">Settings</Link> and choose <strong>Delete account</strong>.</li>
        <li>Type DELETE to confirm.</li>
      </ol>

      <h2>If you can&apos;t sign in</h2>
      <p>
        <Link href="/forgot-password">Reset your password</Link>, or email{" "}
        <a href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20Outlay%20account`}>{SUPPORT_EMAIL}</a>{" "}
        from the address
        you signed up with and we&apos;ll delete the account for you.
      </p>

      <h2>What is deleted</h2>
      <p>
        Your account, expenses, categories, transactions, budgets, recurring expenses, profile picture and reminder
        settings. Nobody can bring them back, so download anything you want to keep first.
      </p>

      <h2>What is kept</h2>
      <p>
        Nothing, if you delete the account yourself. If we delete it for you, we keep a note that it was deleted, when,
        and a partly hidden email address such as ab***@example.com.
      </p>
    </LegalPageLayout>
  );
}
