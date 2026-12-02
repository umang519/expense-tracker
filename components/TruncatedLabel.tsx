"use client";

import { useState } from "react";

interface TruncatedLabelProps {
  text: string;
  /** Tailwind max-width class applied while collapsed, e.g. "max-w-[5.5rem]". */
  maxWidthClass?: string;
}

/**
 * Shows `text` cut off with an ellipsis when it's too long.
 * Desktop: hovering shows the full text via the native `title` tooltip.
 * Touch devices have no hover, so tapping toggles the full text inline.
 */
export default function TruncatedLabel({ text, maxWidthClass = "max-w-[5.5rem]" }: TruncatedLabelProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <button
      type="button"
      title={text}
      aria-label={text}
      aria-expanded={expanded}
      onClick={() => setExpanded((v) => !v)}
      className={`inline-block align-bottom font-[inherit] text-inherit ${
        expanded ? "whitespace-normal break-words" : `truncate ${maxWidthClass}`
      }`}
    >
      {text}
    </button>
  );
}
