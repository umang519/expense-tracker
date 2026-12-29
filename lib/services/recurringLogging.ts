import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { revalidateSummaryCache } from "@/lib/data/summary";
import { getDueDates, parseYmd } from "@/lib/recurring";
import { todayInIndia } from "@/lib/today";
import Expense from "@/models/Expense";
import RecurringExpense, { type IRecurringExpense } from "@/models/RecurringExpense";

type Entry = Pick<
  IRecurringExpense,
  "categoryId" | "amount" | "note" | "frequency" | "startDate" | "endDate" | "lastGeneratedDate"
> & { _id: Types.ObjectId };

/** Logs one entry's due dates, and returns how many there were. */
async function logEntry(userId: Types.ObjectId, entry: Entry, today: Date): Promise<number> {
  const dueDates = getDueDates(entry.frequency, entry.startDate, entry.endDate ?? null, entry.lastGeneratedDate, today);
  if (dueDates.length === 0) return 0;
  const lastDue = dueDates[dueDates.length - 1];

  // Claim these dates before inserting: the conditional update only matches
  // if lastGeneratedDate is still what we read, so a concurrent request (two
  // tabs, or a re-mount) that already claimed them makes this a no-op
  // instead of logging every date twice.
  const claimed = await RecurringExpense.updateOne(
    { _id: entry._id, lastGeneratedDate: entry.lastGeneratedDate },
    { $set: { lastGeneratedDate: lastDue } }
  );
  if (claimed.modifiedCount === 0) return 0;

  try {
    const { categoryId, amount, note } = entry;
    await Expense.insertMany(
      dueDates.map((date) => ({ userId, date, categoryId, amount, note })),
      { ordered: false }
    );
  } catch (err) {
    // Release the claim so the next app open retries these dates.
    await RecurringExpense.updateOne(
      { _id: entry._id, lastGeneratedDate: lastDue },
      { $set: { lastGeneratedDate: entry.lastGeneratedDate } }
    );
    throw err;
  }
  return dueDates.length;
}

/**
 * Logs every expense due up to today (India's day) for the user's running
 * entries, or just for `entryId`. Returns how many were logged.
 */
export async function logDueExpenses(userId: string, entryId?: string): Promise<number> {
  await connectDB();
  const uid = new Types.ObjectId(userId);
  const entries = await RecurringExpense.find({
    userId: uid,
    isActive: true,
    ...(entryId && { _id: new Types.ObjectId(entryId) }),
  }).lean<Entry[]>();

  const today = parseYmd(todayInIndia());
  let logged = 0;
  for (const entry of entries) logged += await logEntry(uid, entry, today);

  if (logged > 0) revalidateSummaryCache(userId);
  return logged;
}
