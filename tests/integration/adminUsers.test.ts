import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

let auth: typeof import("@/lib/auth");
let listRoute: typeof import("@/app/api/admin/users/route");
let detailRoute: typeof import("@/app/api/admin/users/[id]/route");
let User: typeof import("@/models/User").default;
let Expense: typeof import("@/models/Expense").default;
let RefreshToken: typeof import("@/models/RefreshToken").default;
let AdminAuditLog: typeof import("@/models/AdminAuditLog").default;
let PAGE_SIZE: number;

// Fields that must never appear in any admin response.
const SENSITIVE_KEYS = [
  "passwordHash", "verifyOtp", "verifyOtpExpiresAt", "resetOtp", "resetOtpExpiresAt",
  "emailOtp", "emailOtpExpiresAt", "avatarPublicId", "tokenHash", "amount", "note",
];

beforeAll(async () => {
  await startTestDb();
  const { connectDB } = await import("@/lib/db");
  await connectDB();
  auth = await import("@/lib/auth");
  listRoute = await import("@/app/api/admin/users/route");
  detailRoute = await import("@/app/api/admin/users/[id]/route");
  User = (await import("@/models/User")).default;
  Expense = (await import("@/models/Expense")).default;
  RefreshToken = (await import("@/models/RefreshToken")).default;
  AdminAuditLog = (await import("@/models/AdminAuditLog")).default;
  PAGE_SIZE = (await import("@/lib/validation")).ADMIN_USERS_PAGE_SIZE;
});

afterAll(async () => {
  await stopTestDb();
});

afterEach(async () => {
  await clearTestDb();
});

async function adminCookie(): Promise<string> {
  const admin = await User.create({ email: "admin@test.dev", passwordHash: "x", role: "admin", isEmailVerified: true });
  return `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: String(admin._id), email: admin.email, role: "admin" })}`;
}

async function userCookie(): Promise<string> {
  const user = await User.create({ email: "plain@test.dev", passwordHash: "x" });
  return `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: String(user._id), email: user.email, role: "user" })}`;
}

function get(url: string, cookie = "") {
  return new NextRequest(`http://localhost${url}`, { headers: cookie ? { cookie } : {} });
}

async function list(query: string, cookie: string) {
  const res = await listRoute.GET(get(`/api/admin/users${query}`, cookie));
  return { status: res.status, body: await res.json() };
}

async function detail(id: string, cookie: string) {
  const res = await detailRoute.GET(get(`/api/admin/users/${id}`, cookie), { params: Promise.resolve({ id }) });
  return { status: res.status, body: await res.json() };
}

function expectNoSensitiveKeys(value: unknown) {
  const json = JSON.stringify(value);
  for (const key of SENSITIVE_KEYS) expect(json).not.toContain(`"${key}"`);
}

async function addExpenses(userId: Types.ObjectId, count: number) {
  const categoryId = new Types.ObjectId();
  await Expense.insertMany(
    Array.from({ length: count }, (_, i) => ({
      userId, categoryId, amount: 100 + i, note: "secret note", date: new Date(2026, 0, i + 1),
    }))
  );
}

describe("GET /api/admin/users — access", () => {
  it("401 without a session, 403 for a normal user", async () => {
    expect((await list("", "")).status).toBe(401);
    expect((await list("", await userCookie())).status).toBe(403);
  });

  it("400 for an invalid filter value", async () => {
    expect((await list("?status=deleted", await adminCookie())).status).toBe(400);
  });
});

describe("GET /api/admin/users — results", () => {
  it("returns users with expense counts and no sensitive fields", async () => {
    const cookie = await adminCookie();
    const u = await User.create({
      email: "alice@test.dev", name: "Alice", passwordHash: "hash", verifyOtp: "otp", resetOtp: "otp",
    });
    await addExpenses(u._id, 3);

    const { status, body } = await list("?q=alice", cookie);
    expect(status).toBe(200);
    expect(body.total).toBe(1);
    expect(body.users[0]).toMatchObject({ email: "alice@test.dev", name: "Alice", expenseCount: 3 });
    expectNoSensitiveKeys(body);
  });

  it("matches search as a literal prefix — regex characters are escaped", async () => {
    const cookie = await adminCookie();
    await User.create({ email: "axb@test.dev", passwordHash: "x" });
    await User.create({ email: "a.b@test.dev", passwordHash: "x" });

    const { body } = await list(`?q=${encodeURIComponent("a.b")}`, cookie);
    expect(body.users.map((u: { email: string }) => u.email)).toEqual(["a.b@test.dev"]);

    const evil = await list(`?q=${encodeURIComponent("(a+)+$")}`, cookie);
    expect(evil.status).toBe(200);
    expect(evil.body.total).toBe(0);
  });

  it("filters by status and verification", async () => {
    const cookie = await adminCookie(); // admin is verified + active
    await User.create({ email: "off@test.dev", passwordHash: "x", disabledAt: new Date() });
    await User.create({ email: "new@test.dev", passwordHash: "x", isEmailVerified: false });

    const disabled = await list("?status=disabled", cookie);
    expect(disabled.body.users.map((u: { email: string }) => u.email)).toEqual(["off@test.dev"]);

    const unverified = await list("?verified=false", cookie);
    expect(unverified.body.users.map((u: { email: string }) => u.email).sort()).toEqual(["new@test.dev", "off@test.dev"]);

    const active = await list("?status=active", cookie);
    expect(active.body.users.map((u: { email: string }) => u.email)).not.toContain("off@test.dev");
  });

  it("paginates with a stable order and no overlap between pages", async () => {
    const cookie = await adminCookie();
    await User.insertMany(
      Array.from({ length: PAGE_SIZE + 5 }, (_, i) => ({ email: `u${i}@test.dev`, passwordHash: "x" }))
    );

    const page1 = await list("", cookie);
    const page2 = await list("?page=2", cookie);
    expect(page1.body.users).toHaveLength(PAGE_SIZE);
    expect(page2.body.users).toHaveLength(6); // 5 + the admin
    expect(page1.body.totalPages).toBe(2);

    const ids1 = new Set(page1.body.users.map((u: { id: string }) => u.id));
    for (const u of page2.body.users) expect(ids1.has(u.id)).toBe(false);
  });

  it("sorts by last active with never-logged-in users last", async () => {
    const cookie = await adminCookie();
    await User.create({ email: "never@test.dev", passwordHash: "x" });
    await User.create({ email: "old@test.dev", passwordHash: "x", lastLoginAt: new Date("2026-01-01") });
    await User.create({ email: "recent@test.dev", passwordHash: "x", lastLoginAt: new Date("2026-11-01") });

    const { body } = await list("?sort=lastActive", cookie);
    const emails = body.users.map((u: { email: string }) => u.email);
    // The admin from adminCookie() has never logged in either.
    expect(emails.slice(0, 2)).toEqual(["recent@test.dev", "old@test.dev"]);
    expect(emails.slice(2).sort()).toEqual(["admin@test.dev", "never@test.dev"]);
  });
});

describe("GET /api/admin/users/[id]", () => {
  it("401/403 for non-admins", async () => {
    const id = String(new Types.ObjectId());
    expect((await detail(id, "")).status).toBe(401);
    expect((await detail(id, await userCookie())).status).toBe(403);
  });

  it("400 for a malformed id, 404 for an unknown one", async () => {
    const cookie = await adminCookie();
    expect((await detail("not-an-id", cookie)).status).toBe(400);
    expect((await detail(String(new Types.ObjectId()), cookie)).status).toBe(404);
  });

  it("returns profile, usage counts and audit history — never amounts or secrets", async () => {
    const cookie = await adminCookie();
    const u = await User.create({ email: "bob@test.dev", passwordHash: "hash", resetOtp: "otp", isEmailVerified: true });
    await addExpenses(u._id, 2);
    await RefreshToken.create({ userId: u._id, tokenHash: "h1", expiresAt: new Date(Date.now() + 60_000) });
    await RefreshToken.create({ userId: u._id, tokenHash: "h2", expiresAt: new Date(Date.now() - 60_000) });
    await AdminAuditLog.create({ adminId: null, action: "admin_reauth", targetUserId: u._id });

    const { status, body } = await detail(String(u._id), cookie);
    expect(status).toBe(200);
    expect(body.email).toBe("bob@test.dev");
    expect(body.usage).toMatchObject({ expenses: 2, activeSessions: 1 });
    expect(body.usage.firstExpenseDate < body.usage.lastExpenseDate).toBe(true);
    expect(body.auditHistory).toHaveLength(1);
    expectNoSensitiveKeys(body);
  });
});
