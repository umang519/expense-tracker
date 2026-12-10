import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminGuard";
import { adminUserActionRoute } from "@/lib/adminActionRoute";
import { getUserDetail } from "@/lib/data/adminUsers";
import { deleteUserByAdmin } from "@/lib/services/adminUserActions";
import { AdminDeleteUserSchema, ObjectIdSchema } from "@/lib/validation";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireAdmin(req);
  if (!guard.ok) return guard.response;

  const { id } = await params;
  if (!ObjectIdSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid user id" }, { status: 400 });
  }

  const user = await getUserDetail(id);
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
  return NextResponse.json(user);
}

export const DELETE = adminUserActionRoute(
  (input, body) => deleteUserByAdmin(input, body.confirmEmail),
  AdminDeleteUserSchema
);
