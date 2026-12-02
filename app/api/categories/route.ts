import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rateLimit";
import { CategoryCreateSchema } from "@/lib/validation";
import { getCategoriesForUser } from "@/lib/data/expenses";
import Category from "@/models/Category";

export async function GET(req: NextRequest) {
  const auth = await getUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const categories = await getCategoriesForUser(auth.userId);
  return NextResponse.json({ categories });
}

export async function POST(req: NextRequest) {
  const auth = await getUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowed = await checkRateLimit("categories", auth.userId, 30, 60 * 60);
  if (!allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  const body = await req.json();
  const parsed = CategoryCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  await connectDB();

  const parentId = parsed.data.parentId ?? null;
  if (parentId) {
    // The parent must be this user's own, active, top-level group (max depth 2).
    const parent = await Category.exists({
      _id: parentId,
      userId: auth.userId,
      parentId: null,
      isArchived: false,
    });
    if (!parent) {
      return NextResponse.json({ error: "Invalid parent category" }, { status: 400 });
    }
  }

  // Place new category after the last existing one at the same level
  const lastCategory = await Category.findOne({ userId: auth.userId, parentId }).sort({
    sortOrder: -1,
  });
  const sortOrder =
    parsed.data.sortOrder ?? (lastCategory ? lastCategory.sortOrder + 1 : 0);

  const rawName = parsed.data.name.trim();
  const name = rawName ? rawName[0].toUpperCase() + rawName.slice(1) : rawName;

  const category = await Category.create({
    userId: auth.userId,
    name,
    color: parsed.data.color,
    sortOrder,
    isArchived: false,
    ...(parentId ? { parentId } : {}),
    ...(parsed.data.icon ? { icon: parsed.data.icon } : {}),
  });

  return NextResponse.json({ category }, { status: 201 });
}
