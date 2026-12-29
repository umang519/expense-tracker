// Client-side JSON requests for the query and mutation hooks.
import { clientFetch } from "@/lib/client-fetch";

/** A request the server refused. `code` is set when the caller may need to act on the reason. */
export class RequestError extends Error {
  constructor(message: string, public readonly code?: string) {
    super(message);
    this.name = "RequestError";
  }
}

/** Fetches a list endpoint and returns the array it wraps under `key`. */
export async function loadJson<T>(url: string, key: string): Promise<T> {
  const res = await clientFetch(url);
  if (!res.ok) throw new Error(`Failed to load ${key}`);
  return (await res.json())[key];
}

/** Sends a change and returns the response body; failures carry a message fit to show. */
export async function sendJson<T>(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw new Error("You seem to be offline. Check your connection and try again.");
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new RequestError(data.error ?? "That change wasn't saved. Please try again.", data.code);
  return data;
}
