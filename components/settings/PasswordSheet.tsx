"use client";

import { useState, type FormEvent } from "react";
import BottomSheet from "@/components/BottomSheet";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import PasswordInput from "@/components/PasswordInput";
import { MIN_PASSWORD_LENGTH as MIN_LENGTH } from "@/lib/passwordRules";
import { useChangePassword } from "./useAccount";

export default function PasswordSheet({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeated, setRepeated] = useState("");
  const [invalid, setInvalid] = useState("");
  const save = useChangePassword(onSaved);
  const error = invalid || save.error?.message;

  function findProblem(): string {
    if (!current) return "Enter your current password";
    if (next.length < MIN_LENGTH) return `The new password needs at least ${MIN_LENGTH} characters`;
    if (next !== repeated) return "The new passwords don't match";
    return "";
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const problem = findProblem();
    setInvalid(problem);
    if (!problem) save.mutate({ currentPassword: current, newPassword: next });
  }

  const fields = [
    { id: "current-password", label: "Current password", value: current, set: setCurrent, autoComplete: "current-password" },
    { id: "new-password", label: `New password (at least ${MIN_LENGTH} characters)`, value: next, set: setNext, autoComplete: "new-password" },
    { id: "repeat-password", label: "New password again", value: repeated, set: setRepeated, autoComplete: "new-password" },
  ];

  return (
    <BottomSheet title="Change password" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-2">
        {fields.map(({ id, label, value, set, autoComplete }) => (
          <div key={id}>
            <label htmlFor={id} className={FIELD_LABEL}>{label}</label>
            <PasswordInput
              id={id}
              value={value}
              onChange={(e) => set(e.target.value)}
              autoComplete={autoComplete}
              className={FIELD}
            />
          </div>
        ))}
        {/* "Within a day": other devices lose their remembered login now, but
            the access token they already hold lasts up to 24 hours. */}
        <p className="text-[13px] text-app-muted">You stay signed in here. Other devices are signed out within a day.</p>
        {error && <p role="alert" className={FORM_ERROR}>{error}</p>}
        <button type="submit" disabled={save.isPending} className={PRIMARY_BUTTON}>
          {save.isPending ? "Saving…" : "Change password"}
        </button>
      </form>
    </BottomSheet>
  );
}
