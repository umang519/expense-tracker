"use client";

import { useState } from "react";
import SignOutModal from "@/components/SignOutModal";
import { adm } from "./styles";

export default function AdminSignOutButton({ className = "" }: { className?: string }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className={`${adm.button} ${className}`}>
        Sign out
      </button>
      <SignOutModal isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </>
  );
}
