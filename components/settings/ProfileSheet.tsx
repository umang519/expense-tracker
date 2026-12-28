"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Avatar from "@/components/Avatar";
import BottomSheet from "@/components/BottomSheet";
import { FIELD, FIELD_LABEL, FORM_ERROR, PRIMARY_BUTTON } from "@/components/fieldStyles";
import type { SettingsUser } from "./types";
import { useChangeAvatar, useUpdateProfile } from "./useAccount";

export default function ProfileSheet({ user, onClose }: { user: SettingsUser; onClose: () => void }) {
  const [name, setName] = useState(user.name);
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl);
  const save = useUpdateProfile(onClose);
  const avatar = useChangeAvatar(setAvatarUrl);
  const error = save.error ?? avatar.error;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    save.mutate({ name: name.trim() });
  }

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so picking the same file again still counts as a change
    if (file) avatar.mutate(file);
  }

  return (
    <BottomSheet title="Edit profile" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-app-accent-soft text-2xl font-semibold text-app-accent">
            <Avatar name={name} email={user.email} avatarUrl={avatarUrl} />
          </div>
          <label
            className={`flex h-11 cursor-pointer items-center rounded-2xl bg-app-field px-4 text-sm font-semibold focus-within:ring-2 focus-within:ring-app-accent ${avatar.isPending ? "opacity-60" : ""}`}
          >
            {avatar.isPending ? "Saving…" : avatarUrl ? "Change picture" : "Add a picture"}
            <input type="file" accept="image/*" disabled={avatar.isPending} onChange={handleFile} className="sr-only" />
          </label>
          {avatarUrl && !avatar.isPending && (
            <button type="button" onClick={() => avatar.mutate(null)} className="h-11 px-1 text-sm font-semibold text-app-danger">
              Remove
            </button>
          )}
        </div>

        <div>
          <label htmlFor="profile-name" className={FIELD_LABEL}>Name</label>
          <input
            id="profile-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            autoComplete="name"
            placeholder="Your name"
            className={FIELD}
          />
        </div>

        {error && <p role="alert" className={FORM_ERROR}>{error.message}</p>}
        <button type="submit" disabled={save.isPending || avatar.isPending} className={PRIMARY_BUTTON}>
          {save.isPending ? "Saving…" : "Save name"}
        </button>
      </form>
    </BottomSheet>
  );
}
