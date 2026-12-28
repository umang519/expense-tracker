"use client";

import { usePushReminder, type ReminderStatus } from "./usePushReminder";

const HINT: Record<ReminderStatus, string> = {
  loading: "A nudge at 7:30 pm to log the day's expenses",
  off: "A nudge at 7:30 pm to log the day's expenses",
  on: "A nudge at 7:30 pm to log the day's expenses",
  denied: "Notifications are blocked. Allow them in your browser settings",
  unsupported: "This browser doesn't support notifications",
};

export default function ReminderRow() {
  const { status, busy, failed, toggle } = usePushReminder();
  const isOn = status === "on";
  const canToggle = isOn || status === "off";

  return (
    <div className="flex min-h-14 items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p id="reminder-label" className="text-[15px] font-semibold text-app-ink">Evening reminder</p>
        <p className="text-[13px] text-app-muted">{HINT[status]}</p>
        {failed && (
          <p role="alert" className="text-[13px] text-app-danger">That didn&apos;t work. Please try again.</p>
        )}
      </div>
      {status !== "unsupported" && status !== "denied" && (
        <button
          type="button"
          role="switch"
          aria-checked={isOn}
          aria-labelledby="reminder-label"
          disabled={!canToggle || busy}
          onClick={toggle}
          className="flex h-11 w-12 shrink-0 items-center disabled:opacity-50"
        >
          <span className={`h-7 w-12 rounded-full p-0.5 transition-colors ${isOn ? "bg-app-accent-fill" : "bg-app-muted"}`}>
            <span
              className={`block h-6 w-6 rounded-full bg-white transition-transform motion-reduce:transition-none ${isOn ? "translate-x-5" : ""}`}
            />
          </span>
        </button>
      )}
    </div>
  );
}
