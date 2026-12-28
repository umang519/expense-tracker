"use client";

import { useState } from "react";
import RecapSheet from "./RecapSheet";

interface Props {
  month: string;
  currency: string;
  className: string;
}

export default function RecapButton({ month, currency, className }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        Share recap
      </button>
      {open && <RecapSheet month={month} currency={currency} onClose={() => setOpen(false)} />}
    </>
  );
}
