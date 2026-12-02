"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const REAUTH_REQUIRED_CODE = "REAUTH_REQUIRED";

interface PendingAction {
  path: string;
  body?: unknown;
}

export interface AdminActionState {
  busy: boolean;
  message: string | null;
  error: string | null;
  needsPassword: boolean;
}

interface ActionResponse {
  res: Response | null;
  data: { message?: string; error?: string; code?: string };
}

const NETWORK_ERROR: ActionResponse = {
  res: null,
  data: { error: "Network error. Check your connection and try again." },
};

/** Never throws: a network failure comes back as `res: null` with an error message. */
async function postJson(path: string, body?: unknown): Promise<ActionResponse> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as ActionResponse["data"];
    return { res, data };
  } catch {
    return NETWORK_ERROR;
  }
}

/**
 * Runs an admin action. If the server asks for a recent password check
 * (403 REAUTH_REQUIRED), remembers the action, asks for the password via
 * `needsPassword`, and retries it once `confirmPassword` succeeds.
 */
export function useAdminAction() {
  const router = useRouter();
  const pending = useRef<PendingAction | null>(null);
  const [state, setState] = useState<AdminActionState>({ busy: false, message: null, error: null, needsPassword: false });

  const execute = useCallback(
    async (action: PendingAction) => {
      setState({ busy: true, message: null, error: null, needsPassword: false });
      const { res, data } = await postJson(action.path, action.body);

      if (res?.status === 403 && data.code === REAUTH_REQUIRED_CODE) {
        pending.current = action;
        setState({ busy: false, message: null, error: null, needsPassword: true });
        return;
      }
      if (!res?.ok) {
        setState({ busy: false, message: null, error: data.error ?? `Request failed (${res?.status})`, needsPassword: false });
        return;
      }
      setState({ busy: false, message: data.message ?? "Done.", error: null, needsPassword: false });
      router.refresh();
    },
    [router]
  );

  const confirmPassword = useCallback(
    async (password: string) => {
      setState((s) => ({ ...s, busy: true, error: null }));
      const { res, data } = await postJson("/api/admin/reauth", { password });
      if (!res?.ok) {
        setState((s) => ({ ...s, busy: false, error: data.error ?? "Password check failed" }));
        return;
      }
      const action = pending.current;
      pending.current = null;
      if (action) await execute(action);
    },
    [execute]
  );

  const cancelPassword = useCallback(() => {
    pending.current = null;
    setState({ busy: false, message: null, error: null, needsPassword: false });
  }, []);

  return { state, execute, confirmPassword, cancelPassword };
}
