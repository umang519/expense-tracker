"use client";

import { useState } from "react";
import SignOutModal from "@/components/SignOutModal";

export default function AdminSignOutButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
      >
        Sign out
      </button>
      <SignOutModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
