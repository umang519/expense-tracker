import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email")>()),
  sendEmail: vi.fn(),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

let auth: typeof import("@/lib/auth");
let User: typeof import("@/models/User").default;
let Expense: typeof import("@/models/Expense").default;
let Category: typeof import("@/models/Category").default;
let Transaction: typeof import("@/models/Transaction").default;
let RefreshToken: typeof import("@/models/RefreshToken").default;
let AdminAuditLog: typeof import("@/models/AdminAuditLog").default;
let userRoute: typeof import("@/app/api/admin/users/[id]/route");
let meRoute: typeof import("@/app/api/auth/me/route");
let cronRoute: typeof import("@/app/api/cron/cleanup-unverified/route");
let cleanup: typeof import("@/lib/services/unverifiedCleanup");
let deleteAccountModule: typeof import("@/lib/services/deleteAccount");
let auditData: typeof import("@/lib/data/adminAudit");

const DAY_MS = 24 * 60 * 60 * 1000;

beforeAll(async () => {
  await startTestDb();
  const { connectDB } = await import("@/lib/db");
  await connectDB();
  auth = await import("@/lib/auth");
  User = (await import("@/models/User")).default;
  Expense = (await import("@/models/Expense")).default;
  Category = (await import("@/models/Category")).default;
  Transaction = (await import("@/models/Transaction")).default;
  RefreshToken = (await import("@/models/RefreshToken")).default;
  AdminAuditLog = (await import("@/models/AdminAuditLog")).default;
  userRoute = await import("@/app/api/admin/users/[id]/route");
  meRoute = await import("@/app/api/auth/me/route");
  cronRoute = await import("@/app/api/cron/cleanup-unverified/route");
  cleanup = await import("@/lib/services/unverifiedCleanup");
  deleteAccountModule = await import("@/lib/services/deleteAccount");
  auditData = await import("@/lib/data/adminAudit");
});

afterAll(async () => {
  await stopTestDb();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await clearTestDb();
});

function req(url: string, method: string, cookie = "", body?: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

async function makeAdmin() {
  const admin = await User.create({ email: "admin@test.dev", passwordHash: "x", role: "admin", isEmailVerified: true });
  const id = String(admin._id);
  const cookie =
    `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: id, email: admin.email, role: "admin" })}; ` +
    `${auth.ADMIN_REAUTH_COOKIE_NAME}=${await auth.signAdminReauthToken(id)}`;
  return { id, cookie };
}

/** A user owning one of everything, so a cascade can be checked. */
async function userWithData(email: string, extra: Record<string, unknown> = {}) {
  const user = await User.create({ email, passwordHash: "x", isEmailVerified: true, ...extra });
  const category = await Category.create({ userId: user._id, name: "Food", color: "#F97316" });
  await Expense.create({ userId: user._id, categoryId: category._id, amount: 50, date: new Date() });
  await Transaction.create({ userId: user._id, amount: 900, type: "Dr", description: "Rent", date: new Date() });
  await RefreshToken.create({ userId: user._id, tokenHash: `t-${email}`, expiresAt: new Date(Date.now() + DAY_MS) });
  return user;
}

async function ownedCount(userId: Types.ObjectId) {
  const counts = await Promise.all([
    Expense.countDocuments({ userId }),
    Category.countDocuments({ userId }),
    Transaction.countDocuments({ userId }),
    RefreshToken.countDocuments({ userId }),
  ]);
  return counts.reduce((a, b) => a + b, 0);
}

async function adminDelete(targetId: string, cookie: string, confirmEmail: string) {
  const res = await userRoute.DELETE(req(`/api/admin/users/${targetId}`, "DELETE", cookie, { confirmEmail }), {
    params: Promise.resolve({ id: targetId }),
  });
  return { status: res.status, body: await res.json() };
}

describe("admin delete", () => {
  it("rejects a mismatched confirmation email and deletes nothing", async () => {
    const admin = await makeAdmin();
    const user = await userWithData("victim@test.dev");
    const res = await adminDelete(String(user._id), admin.cookie, "someone-else@test.dev");
    expect(res.status).toBe(400);
    expect(await User.exists({ _id: user._id })).not.toBeNull();
    expect(await ownedCount(user._id)).toBe(4);
  });

  it("deletes the account and everything it owns, leaves others alone, audits with a masked email", async () => {
    const admin = await makeAdmin();
    const user = await userWithData("victim@test.dev");
    const bystander = await userWithData("bystander@test.dev");

    const res = await adminDelete(String(user._id), admin.cookie, "  VICTIM@test.dev ");
    expect(res.status).toBe(200);
    expect(await User.exists({ _id: user._id })).toBeNull();
    expect(await ownedCount(user._id)).toBe(0);
    expect(await ownedCount(bystander._id)).toBe(4);

    const row = await AdminAuditLog.findOne({ action: "delete_user" }).lean();
    expect(row?.reason).toBe("Deleted vi***@test.dev");
    expect(row?.reason).not.toContain("victim@");
  });

  it("refuses to delete an admin account", async () => {
    const admin = await makeAdmin();
    const other = await User.create({ email: "admin2@test.dev", passwordHash: "x", role: "admin" });
    expect((await adminDelete(String(other._id), admin.cookie, "admin2@test.dev")).status).toBe(400);
  });

  it("is all-or-nothing: an audit failure deletes nothing", async () => {
    const admin = await makeAdmin();
    const user = await userWithData("victim@test.dev");
    const spy = vi.spyOn(AdminAuditLog, "create").mockRejectedValueOnce(new Error("audit write failed"));

    await expect(adminDelete(String(user._id), admin.cookie, "victim@test.dev")).rejects.toThrow("audit write failed");
    spy.mockRestore();

    expect(await User.exists({ _id: user._id })).not.toBeNull();
    expect(await ownedCount(user._id)).toBe(4);
  });
});

describe("self delete (DELETE /api/auth/me) still removes everything", () => {
  it("deletes the signed-in user's account and data, without an audit row", async () => {
    const user = await userWithData("me@test.dev");
    const cookie = `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: String(user._id), email: user.email, role: "user" })}`;
    const res = await meRoute.DELETE(req("/api/auth/me", "DELETE", cookie));
    expect(res.status).toBe(200);
    expect(await User.exists({ _id: user._id })).toBeNull();
    expect(await ownedCount(user._id)).toBe(0);
    expect(await AdminAuditLog.countDocuments()).toBe(0);
  });
});

describe("unverified account cleanup", () => {
  const old = () => new Date(Date.now() - (cleanup.UNVERIFIED_RETENTION_DAYS + 1) * DAY_MS);

  async function unverified(email: string, createdAt: Date, extra: Record<string, unknown> = {}) {
    // Mongoose keeps an explicitly provided createdAt, so this backdates the signup.
    return User.create({ email, passwordHash: "x", isEmailVerified: false, role: "user", createdAt, ...extra });
  }

  it("removes only old, unverified, non-admin accounts with no expenses or transactions", async () => {
    const target = await unverified("stale@test.dev", old());
    await Category.create({ userId: target._id, name: "Food", color: "#F97316" }); // seeded data doesn't count
    const recent = await unverified("recent@test.dev", new Date());
    const withExpense = await unverified("spender@test.dev", old());
    await Expense.create({ userId: withExpense._id, categoryId: new Types.ObjectId(), amount: 5, date: new Date() });
    const withTx = await unverified("tx@test.dev", old());
    await Transaction.create({ userId: withTx._id, amount: 5, type: "Cr", description: "x", date: new Date() });
    const verified = await User.create({ email: "ok@test.dev", passwordHash: "x", isEmailVerified: true });
    await User.updateOne({ _id: verified._id }, { createdAt: old() }, { timestamps: false });

    const result = await cleanup.cleanupUnverifiedAccounts();
    expect(result.deleted).toBe(1);

    expect(await User.exists({ _id: target._id })).toBeNull();
    expect(await Category.countDocuments({ userId: target._id })).toBe(0);
    for (const kept of [recent, withExpense, withTx, verified]) {
      expect(await User.exists({ _id: kept._id })).not.toBeNull();
    }

    const row = await AdminAuditLog.findOne({ action: "cleanup_unverified" }).lean();
    expect(row?.adminId).toBeNull();
    expect(row?.reason).toContain("st***@test.dev");
  });

  it("older accounts that are kept don't block newer candidates", async () => {
    const keeper = await unverified("keeper@test.dev", new Date(Date.now() - 90 * DAY_MS));
    await Expense.create({ userId: keeper._id, categoryId: new Types.ObjectId(), amount: 5, date: new Date() });
    const newer = await unverified("newer@test.dev", old());

    expect((await cleanup.cleanupUnverifiedAccounts()).deleted).toBe(1);
    expect(await User.exists({ _id: newer._id })).toBeNull();
    expect(await User.exists({ _id: keeper._id })).not.toBeNull();
  });
});

describe("cron route authorization", () => {
  const call = (authorization?: string) =>
    cronRoute.GET(req("/api/cron/cleanup-unverified", "GET", "", undefined, authorization ? { authorization } : {}));

  it("401 without or with a wrong secret, 200 with the right one", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret-value");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect((await call("Bearer s3cret-value")).status).toBe(200);
  });

  it("fails closed when CRON_SECRET is unset — 'Bearer undefined' is not a password", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await call("Bearer undefined")).status).toBe(401);
    expect((await call("Bearer ")).status).toBe(401);
  });
});

describe("audit log listing", () => {
  it("resolves admin and target emails, and marks deleted targets and system actions", async () => {
    const admin = await makeAdmin();
    const live = await User.create({ email: "live@test.dev", passwordHash: "x" });
    const goneId = new Types.ObjectId();
    await AdminAuditLog.create({ adminId: admin.id, action: "disable_user", targetUserId: live._id, reason: "spam" });
    await AdminAuditLog.create({ adminId: null, action: "cleanup_unverified", targetUserId: goneId });

    const page = await auditData.listAuditEntries(1);
    expect(page.total).toBe(2);
    const [system, manual] = page.rows; // newest first
    expect(system).toMatchObject({ isSystem: true, adminEmail: null, targetEmail: null });
    expect(manual).toMatchObject({ isSystem: false, adminEmail: "admin@test.dev", targetEmail: "live@test.dev", reason: "spam" });

    const filtered = await auditData.listAuditEntries(1, "disable_user");
    expect(filtered.rows).toHaveLength(1);
  });
});

describe("maskEmail", () => {
  it("keeps two characters and the domain", () => {
    expect(deleteAccountModule.maskEmail("victim@test.dev")).toBe("vi***@test.dev");
    expect(deleteAccountModule.maskEmail("a@x.io")).toBe("a***@x.io");
    expect(deleteAccountModule.maskEmail("not-an-email")).toBe("***");
  });
});
