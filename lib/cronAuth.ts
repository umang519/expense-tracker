import crypto from "crypto";
import type { NextRequest } from "next/server";

/**
 * True only for Vercel Cron's `Authorization: Bearer <CRON_SECRET>` header.
 * Fails closed: if CRON_SECRET is unset or empty, nothing is authorized
 * (otherwise the expected header would be the guessable "Bearer undefined").
 * Compares in constant time so the secret can't be probed by response timing.
 */
export function isCronAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(req.headers.get("authorization") ?? "");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
