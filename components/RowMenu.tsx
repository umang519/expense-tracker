"use client";

import { useState, type MouseEvent, type ReactNode } from "react";

// Menu height at its tallest (the delete confirmation) plus the bottom bar.
// With less room than this below the ⋮ button, the menu opens upward instead
// of ending up behind the bar.
const MENU_CLEARANCE_PX = 250;

interface Props {
  /** Asked before deleting, e.g. "Delete this expense?" */
  confirmText: string;
  /** The destructive action, when "Delete" isn't the right word for it. */
  deleteLabel?: string;
  onEdit: () => void;
  onDelete: () => void;
  /** One more action, shown between Edit and Delete. */
  extra?: { label: string; icon: ReactNode; onSelect: () => void };
}

/** The ⋮ button on a list row: Edit, an optional extra action, and Delete with a confirmation. */
export default function RowMenu({ confirmText, deleteLabel = "Delete", onEdit, onDelete, extra }: Props) {
  const [view, setView] = useState<"closed" | "actions" | "confirm">("closed");
  const [opensUp, setOpensUp] = useState(false);
  const close = () => setView("closed");

  function toggle(e: MouseEvent<HTMLButtonElement>) {
    if (view !== "closed") return close();
    const { bottom } = e.currentTarget.getBoundingClientRect();
    setOpensUp(window.innerHeight - bottom < MENU_CLEARANCE_PX);
    setView("actions");
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={view !== "closed"}
        aria-label="More options"
        title="More options"
        className="-mr-4 flex h-11 w-9 items-center justify-center rounded-lg text-lg leading-none text-app-muted"
      >
        ⋮
      </button>

      {view !== "closed" && (
        <>
          <div className="fixed inset-0 z-[5]" onClick={close} />
          <div
            className={`absolute right-0 ${opensUp ? "bottom-10" : "top-10"} z-10 w-52 rounded-2xl border border-app-line bg-app-surface py-1 shadow-lg`}
          >
            {view === "confirm" ? (
              <div className="px-3 py-2.5">
                <p className="mb-2.5 text-sm font-medium text-app-ink">{confirmText}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => { close(); onDelete(); }}
                    className="h-10 flex-1 rounded-xl bg-app-danger-fill text-sm font-semibold text-white"
                  >
                    {deleteLabel}
                  </button>
                  <button
                    type="button"
                    onClick={close}
                    className="h-10 flex-1 rounded-xl border border-app-line text-sm text-app-ink"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => { close(); onEdit(); }}
                  className="flex min-h-11 w-full items-center gap-2.5 px-4 text-left text-sm text-app-ink hover:bg-app-field"
                >
                  <span aria-hidden="true" className="text-base leading-none">✎</span>
                  Edit
                </button>
                {extra && (
                  <button
                    type="button"
                    onClick={() => { close(); extra.onSelect(); }}
                    className="flex min-h-11 w-full items-center gap-2.5 px-4 text-left text-sm text-app-ink hover:bg-app-field"
                  >
                    {extra.icon}
                    {extra.label}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView("confirm")}
                  className="flex min-h-11 w-full items-center gap-2.5 px-4 text-left text-sm text-app-danger hover:bg-app-danger-soft"
                >
                  <span aria-hidden="true" className="text-base leading-none">✕</span>
                  {deleteLabel}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
