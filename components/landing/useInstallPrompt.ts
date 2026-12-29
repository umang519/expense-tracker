"use client";

import { useSyncExternalStore } from "react";

// Chromium only, so it isn't in TypeScript's DOM types.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

type InstallState = "unavailable" | "ready" | "installed";

let state: InstallState = "unavailable";
let promptEvent: BeforeInstallPromptEvent | null = null;
const subscribers = new Set<() => void>();

function update(next: InstallState, event: BeforeInstallPromptEvent | null = null) {
  state = next;
  promptEvent = event;
  subscribers.forEach((notify) => notify());
}

// Listening from when the script loads, not from an effect: the browser sends
// the event once and may do so before React has finished starting up.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // Our button replaces the browser's own banner.
    update("ready", event as BeforeInstallPromptEvent);
  });
  window.addEventListener("appinstalled", () => update("installed"));
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

/** Opens the browser's install dialog. Each event can only be used once. */
async function install() {
  const event = promptEvent;
  if (!event) return;
  update("unavailable");
  await event.prompt();
}

export function useInstallPrompt() {
  const current = useSyncExternalStore(subscribe, () => state, () => "unavailable" as const);
  return { state: current, install };
}
