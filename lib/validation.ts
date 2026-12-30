import { z } from "zod";
import { ADMIN_AUDIT_ACTIONS } from "@/lib/adminAuditActions";
import { MIN_PASSWORD_LENGTH } from "@/lib/passwordRules";

export const RegisterSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`),
  name: z.string().trim().optional(),
});

export const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
  rememberMe: z.boolean().optional().default(true),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;

export const AdminReauthSchema = z.object({
  password: z.string().min(1, "Password is required").max(200),
});

export const ADMIN_USERS_PAGE_SIZE = 25;

// Query string for GET /api/admin/users. Every field optional; unknown values
// are rejected (400) rather than silently ignored.
export const AdminUserListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  verified: z.enum(["true", "false"]).optional(),
  joinedWithinDays: z.enum(["7", "30"]).optional(),
  sort: z.enum(["newest", "lastActive"]).default("newest"),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export type AdminUserListQuery = z.infer<typeof AdminUserListQuerySchema>;

export const AdminDisableUserSchema = z.object({
  reason: z.string().trim().min(5, "Give a reason of at least 5 characters").max(500),
});

export const AdminAuditQuerySchema = z.object({
  action: z.enum(ADMIN_AUDIT_ACTIONS).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const AdminDeleteUserSchema = z.object({
  confirmEmail: z.string().trim().min(1, "Type the user's email to confirm").max(254),
});

export const ObjectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

// ── Categories ────────────────────────────────────────────────────────────────

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid hex color (e.g. #F97316)");

export const CategoryCreateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(50),
  color: hexColor,
  sortOrder: z.number().int().optional(),
});

export const CategoryUpdateSchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  color: hexColor.optional(),
  sortOrder: z.number().int().optional(),
  isArchived: z.boolean().optional(),
});

export type CategoryCreateInput = z.infer<typeof CategoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof CategoryUpdateSchema>;

// ── Expenses ──────────────────────────────────────────────────────────────────

const ExpenseFieldsSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  categoryId: z.string().min(1, "Category is required"),
  amount: z.number().positive("Amount must be greater than 0"),
  note: z.string().trim().max(200).optional(),
});

export const ExpenseCreateSchema = ExpenseFieldsSchema.extend({
  /** Sent for expenses added offline, which may arrive more than once. */
  clientId: z.string().min(1).max(100).optional(),
});

export const ExpenseUpdateSchema = ExpenseFieldsSchema.partial();

export type ExpenseCreateInput = z.infer<typeof ExpenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof ExpenseUpdateSchema>;

// ── Transactions ──────────────────────────────────────────────────────────────

export const TransactionCreateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  amount: z.number().positive("Amount must be greater than 0"),
  type: z.enum(["Dr", "Cr"]),
  description: z.string().trim().min(1, "Description is required").max(200),
  isInvestment: z.boolean().optional(),
});

export const TransactionUpdateSchema = TransactionCreateSchema.partial();

export type TransactionCreateInput = z.infer<typeof TransactionCreateSchema>;
export type TransactionUpdateInput = z.infer<typeof TransactionUpdateSchema>;

// ── Budgets ───────────────────────────────────────────────────────────────────

export const BudgetUpsertSchema = z.object({
  categoryId: z.string().nullable(),
  amount: z.number().positive("Amount must be greater than 0"),
});

export const BudgetUpdateSchema = z.object({
  amount: z.number().positive("Amount must be greater than 0"),
});

export type BudgetUpsertInput = z.infer<typeof BudgetUpsertSchema>;
export type BudgetUpdateInput = z.infer<typeof BudgetUpdateSchema>;

// ── Settings ──────────────────────────────────────────────────────────────────

export const UpdateProfileSchema = z.object({
  name: z.string().trim().max(100).optional(),
  currency: z.string().length(3, "Must be a 3-letter currency code").optional(),
  avatarUrl: z
    .string()
    .url()
    .refine((url) => new URL(url).hostname === "res.cloudinary.com", {
      message: "Invalid avatar URL",
    })
    .nullable()
    .optional(),
  avatarPublicId: z.string().max(300).nullable().optional(),
});

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(MIN_PASSWORD_LENGTH, `New password must be at least ${MIN_PASSWORD_LENGTH} characters`),
});

// ── Recurring expenses ────────────────────────────────────────────────────────

export const RecurringExpenseCreateSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  amount: z.number().positive("Amount must be greater than 0"),
  note: z.string().trim().max(200).optional(),
  frequency: z.enum(["monthly", "weekly", "weekdays"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .nullable()
    .optional(),
});

export const RecurringExpenseUpdateSchema = RecurringExpenseCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type RecurringExpenseCreateInput = z.infer<typeof RecurringExpenseCreateSchema>;
export type RecurringExpenseUpdateInput = z.infer<typeof RecurringExpenseUpdateSchema>;
