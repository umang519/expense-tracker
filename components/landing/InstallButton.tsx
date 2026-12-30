"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import BottomSheet from "@/components/BottomSheet";
import { detectInstallPlatform, type InstallPlatform } from "@/lib/installPlatform";
import { useInstallPrompt } from "./useInstallPrompt";

const STEPS = {
  iphone: [
    "Open this page in Safari.",
    "Tap Share. On newer iPhones it's inside the ••• menu.",
    "Choose Add to Home Screen, then Add.",
  ],
  ipad: [
    "Open this page in Safari.",
    "Tap Share at the top right.",
    "Choose Add to Home Screen, then Add.",
  ],
  android: [
    "Open this page in Chrome.",
    "Tap the ⋮ menu at the top.",
    "Choose Install app or Add to Home screen.",
  ],
};

const never = () => () => {};
const detectInBrowser = () => detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints);

/**
 * Installs Outlay from the browser, or shows how where the browser won't let a
 * page do it. Hidden inside the installed app, and on computers that can't install.
 * `serverPlatform` is the server's guess, which only the browser can correct for iPads.
 */
export default function InstallButton({ serverPlatform }: { serverPlatform: InstallPlatform }) {
  const platform = useSyncExternalStore(never, detectInBrowser, () => serverPlatform);
  const { state, install } = useInstallPrompt();
  const [showSteps, setShowSteps] = useState(false);
  const close = useCallback(() => setShowSteps(false), []);

  if (state === "installed") {
    return (
      <p role="status" className="mt-4 text-[15px] text-app-hero-muted">
        Outlay is installed. Open it like any other app.
      </p>
    );
  }
  if (state === "unavailable" && platform === "other") return null;

  return (
    <div className="[@media(display-mode:standalone)]:hidden">
      <button
        type="button"
        onClick={state === "ready" ? install : () => setShowSteps(true)}
        className="mt-3 flex h-[3.25rem] w-full items-center justify-center rounded-2xl bg-app-hero-control text-[15px] font-semibold text-app-hero-ink lg:w-64"
      >
        Install the app
      </button>
      {showSteps && platform !== "other" && (
        <BottomSheet title="Install Outlay" onClose={close}>
          <ol className="list-decimal space-y-3 pb-2 pl-5 pt-1 text-[15px]">
            {STEPS[platform].map((step) => <li key={step}>{step}</li>)}
          </ol>
        </BottomSheet>
      )}
    </div>
  );
}
