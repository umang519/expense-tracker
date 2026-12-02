import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Types } from "mongoose";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

const sendEmail = vi.fn();
vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email")>()),
  sendEmail: (...args: unknown[]) => sendEmail(...args),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));
vi.mock("next/cache", () => ({
  unstable_cache:
    <T extends (...args: never[]) => unknown>(fn: T) =>
    (...args: Parameters<T>) =>
      fn(...args),
  revalidateTag: vi.fn(),
}));

let auth: typeof import("@/lib/auth");
let User: typeof import("@/models/User").default;
let RefreshToken: typeof import("@/models/RefreshToken").default;
let AdminAuditLog: typeof import("@/models/AdminAuditLog").default;
type Handler = (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
const actions: Record<string, Handler> = {};
let loginRoute: typeof import("@/app/api/auth/login/route");
let refreshRoute: typeof import("@/app/api/auth/refresh/route");
let categoriesRoute: typeof import("@/app/api/categories/route");
let sessionEndedRoute: typeof import("@/app/api/auth/session-ended/route");

const PASSWORD = "password123";

beforeAll(async () => {
  await startTestDb();
  const { connectDB } = await import("@/lib/db");
  await connectDB();
  auth = await import("@/lib/auth");
  User = (await import("@/models/User")).default;
  RefreshToken = (await import("@/models/RefreshToken")).default;
  AdminAuditLog = (await import("@/models/AdminAuditLog")).default;
  actions.disable = (await import("@/app/api/admin/users/[id]/disable/route")).POST;
  actions.enable = (await import("@/app/api/admin/users/[id]/enable/route")).POST;
  actions["revoke-sessions"] = (await import("@/app/api/admin/users/[id]/revoke-sessions/route")).POST;
  actions["verify-email"] = (await import("@/app/api/admin/users/[id]/verify-email/route")).POST;
  actions["resend-verification"] = (await import("@/app/api/admin/users/[id]/resend-verification/route")).POST;
  loginRoute = await import("@/app/api/auth/login/route");
  refreshRoute = await import("@/app/api/auth/refresh/route");
  categoriesRoute = await import("@/app/api/categories/route");
  sessionEndedRoute = await import("@/app/api/auth/session-ended/route");
});

afterAll(async () => {
  await stopTestDb();
});

afterEach(async () => {
  sendEmail.mockReset();
  await clearTestDb();
});

function req(url: string, method: string, cookie = "", body?: unknown) {
  return new NextRequest(`http://localhost${url}`, {
    method,
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
}

async function makeAdmin({ reauthed = true } = {}) {
  const admin = await User.create({ email: "admin@test.dev", passwordHash: "x", role: "admin", isEmailVerified: true });
  const id = String(admin._id);
  let cookie = `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: id, email: admin.email, role: "admin" })}`;
  if (reauthed) cookie += `; ${auth.ADMIN_REAUTH_COOKIE_NAME}=${await auth.signAdminReauthToken(id)}`;
  return { id, cookie };
}

async function makeUser(overrides: Record<string, unknown> = {}) {
  const user = await User.create({
    email: "target@test.dev",
    passwordHash: await auth.hashPassword(PASSWORD),
    isEmailVerified: true,
    ...overrides,
  });
  return { user, id: String(user._id) };
}

async function act(action: string, targetId: string, cookie: string, body?: unknown) {
  const res = await actions[action](req(`/api/admin/users/${targetId}/${action}`, "POST", cookie, body), {
    params: Promise.resolve({ id: targetId }),
  });
  return { status: res.status, body: await res.json() };
}

async function addSession(userId: Types.ObjectId | string) {
  const raw = auth.generateRefreshToken();
  await RefreshToken.create({ userId, tokenHash: await auth.hashRefreshToken(raw), expiresAt: new Date(Date.now() + 60_000) });
  return raw;
}

describe("access rules shared by every action", () => {
  it.each(Object.keys({ disable: 1, enable: 1, "revoke-sessions": 1, "verify-email": 1, "resend-verification": 1 }))(
    "%s requires a recent password check",
    async (action) => {
      const admin = await makeAdmin({ reauthed: false });
      const { id } = await makeUser();
      const res = await act(action, id, admin.cookie, { reason: "spam account" });
      expect(res.status).toBe(403);
      expect(res.body.code).toBe("REAUTH_REQUIRED");
    }
  );

  it("refuses a normal user", async () => {
    const { user, id } = await makeUser();
    const cookie = `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: id, email: user.email, role: "user" })}`;
    expect((await act("enable", id, cookie)).status).toBe(403);
  });

  it("refuses acting on yourself or another admin", async () => {
    const admin = await makeAdmin();
    expect((await act("disable", admin.id, admin.cookie, { reason: "testing self" })).status).toBe(400);
    const other = await User.create({ email: "admin2@test.dev", passwordHash: "x", role: "admin" });
    expect((await act("disable", String(other._id), admin.cookie, { reason: "testing admin" })).status).toBe(400);
  });

  it("400 for a malformed id, 404 for an unknown user", async () => {
    const admin = await makeAdmin();
    expect((await act("enable", "nope", admin.cookie)).status).toBe(400);
    expect((await act("enable", String(new Types.ObjectId()), admin.cookie)).status).toBe(404);
  });
});

describe("disable / enable", () => {
  it("requires a reason", async () => {
    const admin = await makeAdmin();
    const { id } = await makeUser();
    expect((await act("disable", id, admin.cookie, { reason: "x" })).status).toBe(400);
  });

  it("disables, revokes sessions, audits, emails — and only once", async () => {
    const admin = await makeAdmin();
    const { user, id } = await makeUser();
    await addSession(user._id);

    const res = await act("disable", id, admin.cookie, { reason: "Spam signups <script>" });
    expect(res.status).toBe(200);

    const after = await User.findById(id).lean();
    expect(after?.disabledAt).toBeInstanceOf(Date);
    expect(after?.disabledReason).toBe("Spam signups <script>");
    expect(await RefreshToken.countDocuments({ userId: user._id })).toBe(0);
    expect(await AdminAuditLog.countDocuments({ targetUserId: user._id, action: "disable_user" })).toBe(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][0].html).toContain("&lt;script&gt;");

    expect((await act("disable", id, admin.cookie, { reason: "again please" })).status).toBe(409);
    expect(await AdminAuditLog.countDocuments({ action: "disable_user" })).toBe(1);
  });

  it("still disables when the email fails, and says so", async () => {
    sendEmail.mockRejectedValueOnce(new Error("SMTP down"));
    const admin = await makeAdmin();
    const { id } = await makeUser();
    const res = await act("disable", id, admin.cookie, { reason: "abuse report" });
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/could not be sent/);
    expect((await User.findById(id).lean())?.disabledAt).toBeInstanceOf(Date);
  });

  it("re-enables a disabled account; 409 when it isn't disabled", async () => {
    const admin = await makeAdmin();
    const { id } = await makeUser({ disabledAt: new Date(), disabledReason: "old" });
    expect((await act("enable", id, admin.cookie)).status).toBe(200);
    const after = await User.findById(id).lean();
    expect(after?.disabledAt).toBeUndefined();
    expect(after?.disabledReason).toBeUndefined();
    expect((await act("enable", id, admin.cookie)).status).toBe(409);
  });
});

describe("state change and audit row are all-or-nothing", () => {
  // Reproduces the bug where the audit write failed AFTER the account was
  // changed, leaving a disabled account with no record of who did it.
  it("disable: an audit failure leaves the account active with sessions intact", async () => {
    const admin = await makeAdmin();
    const { user, id } = await makeUser();
    await addSession(user._id);
    const spy = vi.spyOn(AdminAuditLog, "create").mockRejectedValueOnce(new Error("audit write failed"));

    await expect(act("disable", id, admin.cookie, { reason: "spam account" })).rejects.toThrow("audit write failed");
    spy.mockRestore();

    expect((await User.findById(id).lean())?.disabledAt).toBeUndefined();
    expect(await RefreshToken.countDocuments({ userId: user._id })).toBe(1);
    expect(sendEmail).not.toHaveBeenCalled();
    // And the retry works instead of answering 409.
    expect((await act("disable", id, admin.cookie, { reason: "spam account" })).status).toBe(200);
  });

  it("enable: an audit failure leaves the account disabled", async () => {
    const admin = await makeAdmin();
    const { id } = await makeUser({ disabledAt: new Date(), disabledReason: "old" });
    const spy = vi.spyOn(AdminAuditLog, "create").mockRejectedValueOnce(new Error("audit write failed"));

    await expect(act("enable", id, admin.cookie)).rejects.toThrow("audit write failed");
    spy.mockRestore();

    expect((await User.findById(id).lean())?.disabledAt).toBeInstanceOf(Date);
  });
});

describe("a disabled account is locked out everywhere", () => {
  async function disabledUser() {
    const { user, id } = await makeUser({ disabledAt: new Date() });
    const access = await auth.signJWT({ sub: id, email: user.email, role: "user" });
    return { user, id, cookie: `${auth.COOKIE_NAME}=${access}` };
  }

  it("login: 403 with the right password, still 401 with a wrong one", async () => {
    await disabledUser();
    const ok = await loginRoute.POST(req("/api/auth/login", "POST", "", { email: "target@test.dev", password: PASSWORD }));
    expect(ok.status).toBe(403);
    expect((await ok.json()).code).toBe("ACCOUNT_DISABLED");
    const bad = await loginRoute.POST(req("/api/auth/login", "POST", "", { email: "target@test.dev", password: "wrong" }));
    expect(bad.status).toBe(401);
  });

  it("refresh: rejected even if a refresh token survived", async () => {
    const { user } = await disabledUser();
    const raw = await addSession(user._id);
    const res = await refreshRoute.POST(req("/api/auth/refresh", "POST", `${auth.REFRESH_COOKIE_NAME}=${raw}`));
    expect(res.status).toBe(401);
  });

  it("API: a still-valid access token gets 401", async () => {
    const { cookie } = await disabledUser();
    const res = await categoriesRoute.GET(req("/api/categories", "GET", cookie));
    expect(res.status).toBe(401);
  });

  it("session-ended clears cookies for a disabled account but not an active one", async () => {
    const { cookie } = await disabledUser();
    const res = await sessionEndedRoute.GET(req("/api/auth/session-ended", "GET", cookie));
    expect(new URL(res.headers.get("location")!).pathname).toBe("/login");
    expect(res.cookies.get(auth.COOKIE_NAME)?.value).toBe("");

    const active = await User.create({ email: "fine@test.dev", passwordHash: "x" });
    const activeCookie = `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: String(active._id), email: active.email, role: "user" })}`;
    const res2 = await sessionEndedRoute.GET(req("/api/auth/session-ended", "GET", activeCookie));
    expect(new URL(res2.headers.get("location")!).pathname).toBe("/dashboard");
    expect(res2.cookies.get(auth.COOKIE_NAME)).toBeUndefined();
  });
});

describe("sessions and verification", () => {
  it("revoke-sessions only touches the target's sessions", async () => {
    const admin = await makeAdmin();
    const { user, id } = await makeUser();
    const other = await User.create({ email: "other@test.dev", passwordHash: "x" });
    await addSession(user._id);
    await addSession(user._id);
    await addSession(other._id);

    const res = await act("revoke-sessions", id, admin.cookie);
    expect(res.status).toBe(200);
    expect(await RefreshToken.countDocuments({ userId: user._id })).toBe(0);
    expect(await RefreshToken.countDocuments({ userId: other._id })).toBe(1);
  });

  it("verify-email marks verified, then 409", async () => {
    const admin = await makeAdmin();
    const { id } = await makeUser({ isEmailVerified: false, verifyOtp: "h", verifyOtpExpiresAt: new Date() });
    expect((await act("verify-email", id, admin.cookie)).status).toBe(200);
    const after = await User.findById(id).lean();
    expect(after?.isEmailVerified).toBe(true);
    expect(after?.verifyOtp).toBeUndefined();
    expect((await act("verify-email", id, admin.cookie)).status).toBe(409);
  });

  it("resend-verification emails a code and enforces the cooldown", async () => {
    const admin = await makeAdmin();
    const { id } = await makeUser({ isEmailVerified: false });
    expect((await act("resend-verification", id, admin.cookie)).status).toBe(200);
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect((await act("resend-verification", id, admin.cookie)).status).toBe(429);
  });

  it("resend-verification: 502 and no audit row when the email fails", async () => {
    sendEmail.mockRejectedValueOnce(new Error("SMTP down"));
    const admin = await makeAdmin();
    const { user, id } = await makeUser({ isEmailVerified: false });
    expect((await act("resend-verification", id, admin.cookie)).status).toBe(502);
    expect(await AdminAuditLog.countDocuments({ targetUserId: user._id })).toBe(0);
  });

  it("resend-verification: 409 for an already verified email", async () => {
    const admin = await makeAdmin();
    const { id } = await makeUser();
    expect((await act("resend-verification", id, admin.cookie)).status).toBe(409);
  });
});
