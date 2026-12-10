import { NextRequest, NextResponse } from "next/server";
import type { ZodType } from "zod";
import { requireAdmin } from "@/lib/adminGuard";
import { checkRateLimit } from "@/lib/rateLimit";
import { ObjectIdSchema } from "@/lib/validation";
import {
  AdminActionError,
  type AdminActionInput,
  type AdminActionResult,
} from "@/lib/services/adminUserActions";

const ACTION_LIMIT = 30;
const ACTION_WINDOW_SECONDS = 15 * 60;

type RouteContext = { params: Promise<{ id: string }> };

/**
 * Builds the route handler (POST, or DELETE for account deletion) for one
 * admin action on /api/admin/users/[id](/*).
 * Every action gets the same pipeline, in this order:
 * admin + recent password check → rate limit → id + body validation →
 * service call → AdminActionError mapped to its status (anything else is a
 * real bug and surfaces as a 500).
 */
export function adminUserActionRoute<TBody>(
  run: (input: AdminActionInput, body: TBody) => Promise<AdminActionResult>,
  bodySchema?: ZodType<TBody>
) {
  return async function adminActionHandler(req: NextRequest, { params }: RouteContext) {
    const guard = await requireAdmin(req, { recentAuth: true });
    if (!guard.ok) return guard.response;
    const { adminId } = guard.admin;

    const allowed = await checkRateLimit("admin-action", adminId, ACTION_LIMIT, ACTION_WINDOW_SECONDS);
    if (!allowed) {
      return NextResponse.json({ error: "Too many admin actions. Wait a few minutes." }, { status: 429 });
    }

    const { id } = await params;
    if (!ObjectIdSchema.safeParse(id).success) {
      return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
    }

    let body = undefined as TBody;
    if (bodySchema) {
      const parsed = bodySchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
      }
      body = parsed.data;
    }

    try {
      const result = await run({ adminId, targetUserId: id }, body);
      return NextResponse.json(result);
    } catch (err) {
      if (err instanceof AdminActionError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      throw err;
    }
  };
}
