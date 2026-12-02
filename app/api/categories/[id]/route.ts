import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";
import { CategoryUpdateSchema } from "@/lib/validation";
import { revalidateSummaryCache } from "@/lib/data/summary";
import Category from "@/models/Category";
import Expense from "@/models/Expense";
import { Types } from "mongoose";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const auth = await getUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  const body = await req.json();
  const parsed = CategoryUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  await connectDB();

  const { parentId, ...updateData } = parsed.data;
  if (typeof updateData.name === "string") {
    const trimmed = updateData.name.trim();
    updateData.name = trimmed ? trimmed[0].toUpperCase() + trimmed.slice(1) : trimmed;
  }

  const existing = await Category.exists({ _id: id, userId: auth.userId });
  if (!existing) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const update: { $set: Record<string, unknown>; $unset?: Record<string, 1> } = { $set: updateData };
  if (parentId === null) {
    update.$unset = { parentId: 1 };
  } else if (parentId !== undefined) {
    // Moving under a group: the target must be this user's own, active,
    // top-level group, and the category being moved can't itself have
    // subcategories (max depth 2).
    if (parentId === id) {
      return NextResponse.json({ error: "Invalid parent category" }, { status: 400 });
    }
    const [parent, hasChildren] = await Promise.all([
      Category.exists({ _id: parentId, userId: auth.userId, parentId: null, isArchived: false }),
      Category.exists({ userId: auth.userId, parentId: id }),
    ]);
    if (!parent) {
      return NextResponse.json({ error: "Invalid parent category" }, { status: 400 });
    }
    if (hasChildren) {
      return NextResponse.json(
        { error: "A category with subcategories can't be moved under another one" },
        { status: 400 }
      );
    }
    update.$set.parentId = parentId;
  }

  const category = await Category.findOneAndUpdate(
    { _id: id, userId: auth.userId },
    update,
    { new: true }
  );

  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  // Summaries $lookup the category's name/color/parent, so a rename/recolor/
  // move must expire them. (DELETE needs no revalidation: it only hard-deletes categories
  // with no expenses, and archiving doesn't change what summaries show.)
  revalidateSummaryCache(auth.userId);
  return NextResponse.json({ category });
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const auth = await getUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  await connectDB();

  const category = await Category.findOne({ _id: id, userId: auth.userId });
  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const [hasExpenses, hasChildren] = await Promise.all([
    Expense.exists({ categoryId: id, userId: auth.userId }),
    // A group whose expenses all sit in its subcategories has none of its own,
    // but hard-deleting it would orphan those subcategories.
    Category.exists({ userId: auth.userId, parentId: id }),
  ]);

  if (hasExpenses || hasChildren) {
    // Archive instead of deleting to preserve expense history
    category.isArchived = true;
    await category.save();
    return NextResponse.json({ category, archived: true });
  }

  await category.deleteOne();
  return NextResponse.json({ deleted: true });
}
