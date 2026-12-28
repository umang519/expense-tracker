"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { sendJson } from "@/lib/api-request";

export type ReminderStatus = "loading" | "unsupported" | "denied" | "on" | "off";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) output[i] = raw.charCodeAt(i);
  return output;
}

type Capability = "pending" | "ok" | "unsupported" | "denied";

// Synchronous browser checks. Read via useSyncExternalStore rather than a
// useState initializer: initializers also run during SSR, where the answer is
// unknowable, and a different first client render ("denied" in incognito,
// "unsupported" in some private modes) is a hydration mismatch.
function getCapability(): Capability {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "ok";
}
const noopSubscribe = () => () => {};
const getServerCapability = (): Capability => "pending";

async function subscribeDevice() {
  const reg = await navigator.serviceWorker.ready;
  const { publicKey } = await (await fetch("/api/push/vapid-key")).json();
  const sub = await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  });
  const { keys } = sub.toJSON();
  try {
    await sendJson("POST", "/api/push/subscribe", {
      endpoint: sub.endpoint,
      keys: { p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" },
    });
  } catch (err) {
    // The server doesn't know this device, so it would never be reminded.
    // Leaving it subscribed would show the reminder as on.
    await sub.unsubscribe();
    throw err;
  }
}

async function unsubscribeDevice() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await sendJson("DELETE", "/api/push/subscribe", { endpoint: sub.endpoint });
  await sub.unsubscribe();
}

/** Whether this device gets the evening reminder, and a way to change that. */
export function usePushReminder() {
  const capability = useSyncExternalStore(noopSubscribe, getCapability, getServerCapability);
  const [subscription, setSubscription] = useState<"loading" | "on" | "off">("loading");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (getCapability() !== "ok") return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscription(sub ? "on" : "off"))
      .catch(() => setSubscription("off"));
  }, []);

  async function toggle() {
    const turningOn = subscription !== "on";
    setBusy(true);
    setFailed(false);
    try {
      await (turningOn ? subscribeDevice() : unsubscribeDevice());
      setSubscription(turningOn ? "on" : "off");
    } catch {
      // A refused permission shows as "denied"; anything else needs saying.
      setFailed(getCapability() === "ok");
    } finally {
      setBusy(false);
    }
  }

  const status: ReminderStatus =
    capability === "pending" ? "loading" : capability === "ok" ? subscription : capability;
  return { status, busy, failed, toggle };
}
