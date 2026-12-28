"use client";

import { useCallback, useState } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import { currencyName } from "@/lib/currencies";
import AboutSection from "./AboutSection";
import CurrencySheet from "./CurrencySheet";
import DeleteAccountSheet from "./DeleteAccountSheet";
import EmailSheet from "./EmailSheet";
import PasswordSheet from "./PasswordSheet";
import ProfileSheet from "./ProfileSheet";
import ReminderRow from "./ReminderRow";
import SettingsHero from "./SettingsHero";
import { RowButton, RowLink, Section } from "./SettingsRows";
import SignOutSheet from "./SignOutSheet";
import type { SettingsUser } from "./types";

type Sheet = "profile" | "email" | "password" | "currency" | "signOut" | "delete";

export default function SettingsView({ user, appVersion }: { user: SettingsUser; appVersion: string }) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  // Confirms the changes that leave nothing different to see on this screen.
  const [notice, setNotice] = useState("");
  const close = useCallback(() => setSheet(null), []);

  function open(next: Sheet) {
    setNotice("");
    setSheet(next);
  }

  function finish(message: string) {
    setSheet(null);
    setNotice(message);
  }

  return (
    <main className="min-h-screen bg-app-canvas">
      <SettingsHero user={user} onEdit={() => open("profile")} />

      <div className="mx-auto max-w-lg space-y-6 px-6 pb-8 pt-6">
        {notice && (
          <p role="status" className="rounded-2xl bg-app-accent-soft px-4 py-3 text-sm font-medium text-app-ink">{notice}</p>
        )}

        <Section title="Your money">
          <RowLink label="Recurring expenses" href="/recurring" />
          <RowLink label="Reports and export" href="/reports" />
          <RowButton label="Currency" value={currencyName(user.currency)} onClick={() => open("currency")} />
        </Section>

        <Section title="This device">
          <p id="appearance-label" className="mb-2 mt-3 text-[15px] font-semibold text-app-ink">Appearance</p>
          <ThemeToggle labelledBy="appearance-label" />
          <div className="mt-2"><ReminderRow /></div>
        </Section>

        <Section title="Account">
          <RowButton label="Email" value={user.email} onClick={() => open("email")} />
          <RowButton label="Password" value="Change" onClick={() => open("password")} />
          {user.isAdmin && <RowLink label="Admin console" href="/admin" />}
          <RowButton label="Sign out" onClick={() => open("signOut")} />
        </Section>

        <AboutSection appVersion={appVersion} />

        {/* Last on the page, well away from Sign out, so the two aren't a mis-tap apart. */}
        <button
          type="button"
          onClick={() => open("delete")}
          className="min-h-11 text-sm font-semibold text-app-danger"
        >
          Delete account
        </button>
      </div>

      {sheet === "profile" && <ProfileSheet user={user} onClose={close} />}
      {sheet === "email" && (
        <EmailSheet currentEmail={user.email} onClose={close} onSaved={() => finish("Email changed. Use the new one to sign in.")} />
      )}
      {sheet === "password" && <PasswordSheet onClose={close} onSaved={() => finish("Password changed.")} />}
      {sheet === "currency" && <CurrencySheet current={user.currency} onClose={close} />}
      {sheet === "signOut" && <SignOutSheet onClose={close} />}
      {sheet === "delete" && <DeleteAccountSheet onClose={close} />}
    </main>
  );
}
