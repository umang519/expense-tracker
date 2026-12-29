import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

let auth: typeof import("@/lib/auth");
let guard: typeof import("@/lib/adminGuard");
let adminAccess: typeof import("@/lib/adminAccess");
let statsRoute: typeof import("@/app/api/admin/stats/route");
let reauthRoute: typeof import("@/app/api/admin/reauth/route");
let loginRoute: typeof import("@/app/api/auth/login/route");
let User: typeof import("@/models/User").default;
let AdminAuditLog: typeof import("@/models/AdminAuditLog").default;

const PASSWORD = "adminpass123";

beforeAll(async () => {
  await startTestDb();
  const { connectDB } = await import("@/lib/db");
  await connectDB();
  auth = await import("@/lib/auth");
  guard = await import("@/lib/adminGuard");
  adminAccess = await import("@/lib/adminAccess");
  statsRoute = await import("@/app/api/admin/stats/route");
  reauthRoute = await import("@/app/api/admin/reauth/route");
  loginRoute = await import("@/app/api/auth/login/route");
  User = (await import("@/models/User")).default;
  AdminAuditLog = (await import("@/models/AdminAuditLog")).default;
});

afterAll(async () => {
  await stopTestDb();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await clearTestDb();
});

function request(url: string, method: string, cookie = "", body?: unknown) {
  return new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

async function createUser(email: string, role: "user" | "admin") {
  const user = await User.create({ isEmailVerified: true, email, role, passwordHash: await auth.hashPassword(PASSWORD) });
  const userId = String(user._id);
  const access = await auth.signJWT({ sub: userId, email, role });
  return { user, userId, cookie: `${auth.COOKIE_NAME}=${access}` };
}

describe("requireAdmin via GET /api/admin/stats", () => {
  it("returns 401 without a session", async () => {
    const res = await statsRoute.GET(request("/api/admin/stats", "GET"));
    expect(res.status).toBe(401);
  });

  it("returns 403 for a normal user", async () => {
    const { cookie } = await createUser("user@test.dev", "user");
    const res = await statsRoute.GET(request("/api/admin/stats", "GET", cookie));
    expect(res.status).toBe(403);
  });

  it("returns 200 for an admin", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    const res = await statsRoute.GET(request("/api/admin/stats", "GET", cookie));
    expect(res.status).toBe(200);
  });

  it("returns 403 when the JWT still says admin but the account was demoted", async () => {
    const { user, cookie } = await createUser("admin@test.dev", "admin");
    await User.updateOne({ _id: user._id }, { role: "user" });
    const res = await statsRoute.GET(request("/api/admin/stats", "GET", cookie));
    expect(res.status).toBe(403);
  });

  it("returns 403 for a disabled admin account", async () => {
    const { user, cookie } = await createUser("admin@test.dev", "admin");
    await User.updateOne({ _id: user._id }, { disabledAt: new Date() });
    const res = await statsRoute.GET(request("/api/admin/stats", "GET", cookie));
    expect(res.status).toBe(403);
  });
});

describe("requireAdmin recentAuth", () => {
  async function check(cookie: string) {
    return guard.requireAdmin(request("/api/admin/x", "POST", cookie), { recentAuth: true });
  }

  it("asks for re-auth when there is no reauth cookie", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    const result = await check(cookie);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
      expect((await result.response.json()).code).toBe(guard.REAUTH_REQUIRED_CODE);
    }
  });

  it("passes with a reauth token issued to the same admin", async () => {
    const { userId, cookie } = await createUser("admin@test.dev", "admin");
    const reauth = await auth.signAdminReauthToken(userId);
    const result = await check(`${cookie}; ${auth.ADMIN_REAUTH_COOKIE_NAME}=${reauth}`);
    expect(result.ok).toBe(true);
  });

  it("rejects a reauth token issued to a different admin", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    const other = await createUser("admin2@test.dev", "admin");
    const reauth = await auth.signAdminReauthToken(other.userId);
    const result = await check(`${cookie}; ${auth.ADMIN_REAUTH_COOKIE_NAME}=${reauth}`);
    expect(result.ok).toBe(false);
  });

  it("rejects an access token placed in the reauth cookie", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    const accessValue = cookie.split("=")[1];
    const result = await check(`${cookie}; ${auth.ADMIN_REAUTH_COOKIE_NAME}=${accessValue}`);
    expect(result.ok).toBe(false);
  });

  it("a reauth token never works as an access token", async () => {
    const { userId } = await createUser("admin@test.dev", "admin");
    const reauth = await auth.signAdminReauthToken(userId);
    expect(await auth.verifyJWT(reauth)).toBeNull();
  });
});

describe("POST /api/admin/reauth", () => {
  async function reauth(cookie: string, password: unknown) {
    return reauthRoute.POST(request("/api/admin/reauth", "POST", cookie, { password }));
  }

  it("grants a reauth cookie scoped to /api/admin and writes an audit row", async () => {
    const { user, cookie } = await createUser("admin@test.dev", "admin");
    const res = await reauth(cookie, PASSWORD);
    expect(res.status).toBe(200);

    const setCookie = res.cookies.get(auth.ADMIN_REAUTH_COOKIE_NAME);
    expect(setCookie?.value).toBeTruthy();
    expect(setCookie?.path).toBe("/api/admin");
    expect(setCookie?.httpOnly).toBe(true);

    const rows = await AdminAuditLog.find({ targetUserId: user._id }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0].action).toBe("admin_reauth");
    expect(String(rows[0].adminId)).toBe(String(user._id));
  });

  it("rejects a wrong password without setting the cookie or auditing", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    const res = await reauth(cookie, "wrong-password");
    expect(res.status).toBe(401);
    expect(res.cookies.get(auth.ADMIN_REAUTH_COOKIE_NAME)).toBeUndefined();
    expect(await AdminAuditLog.countDocuments()).toBe(0);
  });

  it("returns 400 for a missing password", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    const res = await reauth(cookie, undefined);
    expect(res.status).toBe(400);
  });

  it("returns 403 for a normal user", async () => {
    const { cookie } = await createUser("user@test.dev", "user");
    const res = await reauth(cookie, PASSWORD);
    expect(res.status).toBe(403);
  });

  it("rate-limits password guesses per admin account", async () => {
    const { cookie } = await createUser("admin@test.dev", "admin");
    for (let i = 0; i < 5; i++) {
      expect((await reauth(cookie, "wrong-password")).status).toBe(401);
    }
    expect((await reauth(cookie, PASSWORD)).status).toBe(429);
  });
});

describe("resolveRole follows ADMIN_EMAILS both ways", () => {
  it("promotes an allowlisted user", async () => {
    vi.stubEnv("ADMIN_EMAILS", "boss@test.dev");
    const { user } = await createUser("boss@test.dev", "user");
    expect(await adminAccess.resolveRole(user)).toBe("admin");
    expect((await User.findById(user._id).lean())?.role).toBe("admin");
  });

  it("demotes an admin whose email was removed from the allowlist", async () => {
    vi.stubEnv("ADMIN_EMAILS", "someone-else@test.dev");
    const { user } = await createUser("old-admin@test.dev", "admin");
    expect(await adminAccess.resolveRole(user)).toBe("user");
    expect((await User.findById(user._id).lean())?.role).toBe("user");
  });

  it("treats an unset allowlist as no admins (fails closed)", async () => {
    vi.stubEnv("ADMIN_EMAILS", "");
    const { user } = await createUser("admin@test.dev", "admin");
    expect(await adminAccess.resolveRole(user)).toBe("user");
  });
});

describe("lastLoginAt", () => {
  it("is set by a successful login", async () => {
    const { user } = await createUser("user@test.dev", "user");
    const res = await loginRoute.POST(
      request("/api/auth/login", "POST", "", { email: "user@test.dev", password: PASSWORD, rememberMe: false })
    );
    expect(res.status).toBe(200);
    const after = await User.findById(user._id).lean();
    expect(after?.lastLoginAt).toBeInstanceOf(Date);
  });
});
