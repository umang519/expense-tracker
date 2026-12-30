import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getActiveUserFromRequest } from "@/lib/session";
import { checkRateLimit } from "@/lib/rateLimit";
import { ExpenseCreateSchema } from "@/lib/validation";
import { getExpensesForMonth } from "@/lib/data/expenses";
import { revalidateSummaryCache } from "@/lib/data/summary";
import Expense from "@/models/Expense";
import Category from "@/models/Category";
import { Types } from "mongoose";

const DUPLICATE_KEY = 11000;

/** The expense this user already saved under `clientId`, if any. */
function findSaved(userId: string, clientId: string) {
  return Expense.findOne({ userId, clientId }).populate("categoryId", "name color");
}

export async function GET(req: NextRequest) {
  const auth = await getActiveUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const month = searchParams.get("month"); // YYYY-MM

  if (!month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "month param required (YYYY-MM)" }, { status: 400 });
  }

  const expenses = await getExpensesForMonth(auth.userId, month);
  return NextResponse.json({ expenses });
}

export async function POST(req: NextRequest) {
  const auth = await getActiveUserFromRequest(req);
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowed = await checkRateLimit("expenses", auth.userId, 200, 60 * 60);
  if (!allowed) {
    return NextResponse.json({ error: "Too many requests. Please slow down." }, { status: 429 });
  }

  const body = await req.json();
  const parsed = ExpenseCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  const { date, categoryId, amount, note, clientId } = parsed.data;

  if (!Types.ObjectId.isValid(categoryId)) {
    return NextResponse.json({ error: "Invalid category" }, { status: 400 });
  }

  await connectDB();

  // Before the category check: a repeat must succeed even if the category was
  // archived since, or it would stay queued on the device forever.
  if (clientId) {
    const saved = await findSaved(auth.userId, clientId);
    if (saved) return NextResponse.json({ expense: saved });
  }

  // Verify the category belongs to this user
  const category = await Category.findOne({
    _id: categoryId,
    userId: auth.userId,
    isArchived: false,
  });
  if (!category) {
    return NextResponse.json({ error: "Category not found" }, { status: 404 });
  }

  const [y, m, d] = date.split("-").map(Number);
  let expense;
  try {
    expense = await Expense.create({
      userId: auth.userId,
      date: new Date(Date.UTC(y, m - 1, d)),
      categoryId,
      amount,
      note,
      clientId,
    });
  } catch (err) {
    // The same expense, sent at the same moment, got in first.
    const saved =
      clientId && (err as { code?: number }).code === DUPLICATE_KEY && (await findSaved(auth.userId, clientId));
    if (!saved) throw err;
    return NextResponse.json({ expense: saved });
  }

  const populated = await expense.populate("categoryId", "name color");
  revalidateSummaryCache(auth.userId);
  return NextResponse.json({ expense: populated }, { status: 201 });
}
