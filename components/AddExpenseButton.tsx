"use client";

import { useState } from "react";
import AddExpenseSheet from "./AddExpenseSheet";

export default function AddExpenseButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Add expense"
        className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-app-accent-fill text-white transition-transform active:scale-95 motion-reduce:transition-none"
      >
        <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
      <AddExpenseSheet isOpen={open} onClose={() => setOpen(false)} />
    </>
  );
}
