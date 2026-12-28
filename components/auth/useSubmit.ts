"use client";

import { useState } from "react";

/** Runs a form's request, tracking whether it's in progress and what went wrong. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  /** `leaves`: the action ends by opening another page, so stay busy until that page replaces this one. */
  async function run(action: () => Promise<void>, { leaves = false } = {}) {
    setPending(true);
    setError("");
    try {
      await action();
      if (!leaves) setPending(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Please try again.");
      setPending(false);
    }
  }

  return { pending, error, setError, run };
}
