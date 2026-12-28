"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getStoredTheme, setStoredTheme, applyTheme, subscribeTheme, type ThemePreference } from "@/lib/theme";

const OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export default function ThemeToggle({ labelledBy }: { labelledBy: string }) {
  const theme = useSyncExternalStore(subscribeTheme, getStoredTheme, () => "system" as ThemePreference);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  return (
    <div role="group" aria-labelledby={labelledBy} className="grid grid-cols-3 gap-1.5">
      {OPTIONS.map(({ value, label }) => (
        <button
          key={value}
          type="button"
          onClick={() => setStoredTheme(value)}
          aria-pressed={theme === value}
          className={`h-11 rounded-2xl text-sm font-semibold transition-colors ${
            theme === value ? "bg-app-ink text-app-surface" : "bg-app-field text-app-ink"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
