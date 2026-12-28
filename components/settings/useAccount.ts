"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { sendJson } from "@/lib/api-request";
import { uploadAvatar } from "@/lib/avatarUpload";

// The page and the app layout read the user on the server, so a change has to
// re-render them to show up.

export function useUpdateProfile(onSaved: () => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: (values: { name?: string; currency?: string }) => sendJson("PATCH", "/api/auth/me", values),
    onSuccess: () => {
      router.refresh();
      onSaved();
    },
  });
}

/** Uploads a new profile picture, or removes it when given null. */
export function useChangeAvatar(onChanged: (url: string | undefined) => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: async (file: File | null) => {
      const avatar = file ? await uploadAvatar(file) : { avatarUrl: null, avatarPublicId: null };
      await sendJson("PATCH", "/api/auth/me", avatar);
      return avatar.avatarUrl ?? undefined;
    },
    onSuccess: (url) => {
      router.refresh();
      onChanged(url);
    },
  });
}

export function useChangePassword(onSaved: () => void) {
  return useMutation({
    mutationFn: (values: { currentPassword: string; newPassword: string }) =>
      sendJson("POST", "/api/auth/change-password", values),
    onSuccess: onSaved,
  });
}

export function useRequestEmailChange(onSent: () => void) {
  return useMutation({
    mutationFn: (email: string) => sendJson("POST", "/api/auth/email-change/request", { email }),
    onSuccess: onSent,
  });
}

export function useConfirmEmailChange(onSaved: () => void) {
  const router = useRouter();
  return useMutation({
    mutationFn: (otp: string) => sendJson("POST", "/api/auth/email-change/confirm", { otp }),
    onSuccess: () => {
      router.refresh();
      onSaved();
    },
  });
}
