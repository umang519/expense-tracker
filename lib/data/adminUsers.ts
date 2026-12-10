import { Types, type FilterQuery, type SortOrder } from "mongoose";
import { connectDB } from "@/lib/db";
import { ADMIN_USERS_PAGE_SIZE, type AdminUserListQuery } from "@/lib/validation";
import User, { type IUser } from "@/models/User";
import Expense from "@/models/Expense";
import Category from "@/models/Category";
import Transaction from "@/models/Transaction";
import RecurringExpense from "@/models/RecurringExpense";
import Budget from "@/models/Budget";
import RefreshToken from "@/models/RefreshToken";
import PushSubscription from "@/models/PushSubscription";
import AdminAuditLog from "@/models/AdminAuditLog";

// Admin-only, cross-user reads (see lib/data/admin.ts for why this is the one
// deliberate exception to "every query scoped by userId"). Callers must pass
// requireAdmin() first.
//
// PRIVACY: only account metadata and COUNTS leave this file — never expense
// amounts, notes or transactions (docs/ADMIN_USERS_PLAN.md decision #1).
// Projections are explicit allowlists so a new sensitive User field can't
// leak by default.

const DAY_MS = 24 * 60 * 60 * 1000;
const AUDIT_HISTORY_LIMIT = 20;

const LIST_FIELDS = "email name role isEmailVerified disabledAt createdAt lastLoginAt";
const DETAIL_FIELDS = `${LIST_FIELDS} pendingEmail currency disabledReason updatedAt`;

export interface AdminUserListItem {
  id: string;
  email: string;
  name: string | null;
  role: "user" | "admin";
  isEmailVerified: boolean;
  disabledAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  expenseCount: number;
}

export interface AdminUserListResult {
  users: AdminUserListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildListFilter(query: AdminUserListQuery): FilterQuery<IUser> {
  const filter: FilterQuery<IUser> = {};
  if (query.q) {
    // Escaped prefix match: user input can't inject regex (or ReDoS).
    const prefix = new RegExp(`^${escapeRegex(query.q)}`, "i");
    filter.$or = [{ email: prefix }, { name: prefix }];
  }
  if (query.status === "disabled") filter.disabledAt = { $ne: null };
  if (query.status === "active") filter.disabledAt = null;
  if (query.verified) filter.isEmailVerified = query.verified === "true";
  if (query.joinedWithinDays) {
    filter.createdAt = { $gte: new Date(Date.now() - Number(query.joinedWithinDays) * DAY_MS) };
  }
  return filter;
}

// _id tiebreaker keeps page boundaries stable when timestamps are equal.
const SORTS: Record<AdminUserListQuery["sort"], Record<string, SortOrder>> = {
  newest: { createdAt: -1, _id: -1 },
  lastActive: { lastLoginAt: -1, _id: -1 },
};

// One grouped aggregation for the whole page instead of a count per user (N+1).
async function countExpensesByUser(userIds: Types.ObjectId[]): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map();
  const rows = await Expense.aggregate<{ _id: Types.ObjectId; count: number }>([
    { $match: { userId: { $in: userIds } } },
    { $group: { _id: "$userId", count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

const toIso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

export async function listUsers(query: AdminUserListQuery): Promise<AdminUserListResult> {
  await connectDB();
  const filter = buildListFilter(query);

  const [docs, total] = await Promise.all([
    User.find(filter)
      .select(LIST_FIELDS)
      .sort(SORTS[query.sort])
      .skip((query.page - 1) * ADMIN_USERS_PAGE_SIZE)
      .limit(ADMIN_USERS_PAGE_SIZE)
      .lean(),
    User.countDocuments(filter),
  ]);

  const expenseCounts = await countExpensesByUser(docs.map((d) => d._id as Types.ObjectId));

  return {
    users: docs.map((d) => ({
      id: String(d._id),
      email: d.email,
      name: d.name ?? null,
      role: d.role,
      isEmailVerified: d.isEmailVerified,
      disabledAt: toIso(d.disabledAt),
      createdAt: d.createdAt.toISOString(),
      lastLoginAt: toIso(d.lastLoginAt),
      expenseCount: expenseCounts.get(String(d._id)) ?? 0,
    })),
    page: query.page,
    pageSize: ADMIN_USERS_PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE)),
  };
}

export interface AdminUserUsage {
  expenses: number;
  categories: number;
  transactions: number;
  recurring: number;
  budgets: number;
  activeSessions: number;
  pushSubscriptions: number;
  firstExpenseDate: string | null;
  lastExpenseDate: string | null;
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  byAdminId: string | null;
  reason: string | null;
  createdAt: string;
}

export interface AdminUserDetail {
  id: string;
  email: string;
  name: string | null;
  role: "user" | "admin";
  isEmailVerified: boolean;
  pendingEmail: string | null;
  currency: string;
  disabledAt: string | null;
  disabledReason: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  usage: AdminUserUsage;
  auditHistory: AdminAuditEntry[];
}

async function getUsage(userId: Types.ObjectId): Promise<AdminUserUsage> {
  const byUser = { userId };
  const [expenses, categories, transactions, recurring, budgets, activeSessions, pushSubscriptions, first, last] =
    await Promise.all([
      Expense.countDocuments(byUser),
      Category.countDocuments(byUser),
      Transaction.countDocuments(byUser),
      RecurringExpense.countDocuments(byUser),
      Budget.countDocuments(byUser),
      RefreshToken.countDocuments({ userId, expiresAt: { $gt: new Date() } }),
      PushSubscription.countDocuments(byUser),
      // Only the date is selected — never amount or note.
      Expense.findOne(byUser).sort({ date: 1 }).select("date").lean(),
      Expense.findOne(byUser).sort({ date: -1 }).select("date").lean(),
    ]);
  return {
    expenses,
    categories,
    transactions,
    recurring,
    budgets,
    activeSessions,
    pushSubscriptions,
    firstExpenseDate: toIso(first?.date),
    lastExpenseDate: toIso(last?.date),
  };
}

async function getAuditHistory(userId: Types.ObjectId): Promise<AdminAuditEntry[]> {
  const rows = await AdminAuditLog.find({ targetUserId: userId })
    .sort({ createdAt: -1 })
    .limit(AUDIT_HISTORY_LIMIT)
    .lean();
  return rows.map((r) => ({
    id: String(r._id),
    action: r.action,
    byAdminId: r.adminId ? String(r.adminId) : null,
    reason: r.reason ?? null,
    createdAt: r.createdAt.toISOString(),
  }));
}

/** Returns null when no user has this id. `userId` must be a valid ObjectId string. */
export async function getUserDetail(userId: string): Promise<AdminUserDetail | null> {
  await connectDB();
  const id = new Types.ObjectId(userId);
  const user = await User.findById(id).select(DETAIL_FIELDS).lean();
  if (!user) return null;

  const [usage, auditHistory] = await Promise.all([getUsage(id), getAuditHistory(id)]);

  return {
    id: String(user._id),
    email: user.email,
    name: user.name ?? null,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    pendingEmail: user.pendingEmail ?? null,
    currency: user.currency,
    disabledAt: toIso(user.disabledAt),
    disabledReason: user.disabledReason ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    lastLoginAt: toIso(user.lastLoginAt),
    usage,
    auditHistory,
  };
}
