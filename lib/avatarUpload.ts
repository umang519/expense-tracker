import { sendJson } from "@/lib/api-request";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

interface UploadSignature {
  signature: string;
  timestamp: number;
  folder: string;
  apiKey: string;
  cloudName: string;
}

/** Sends a picture straight to Cloudinary; the caller saves the returned link to the profile. */
export async function uploadAvatar(file: File): Promise<{ avatarUrl: string; avatarPublicId: string }> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file");
  if (file.size > MAX_AVATAR_BYTES) throw new Error("Choose a picture smaller than 5 MB");

  const { signature, timestamp, folder, apiKey, cloudName } =
    await sendJson<UploadSignature>("POST", "/api/auth/avatar-signature");
  const form = new FormData();
  form.append("file", file);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  form.append("folder", folder);

  const failure = "The picture didn't upload. Please try again.";
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: "POST", body: form })
    .catch(() => { throw new Error(failure); });
  const uploaded = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(uploaded.error?.message ?? failure);
  return { avatarUrl: uploaded.secure_url, avatarPublicId: uploaded.public_id };
}
