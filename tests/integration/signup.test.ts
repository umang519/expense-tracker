import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { clearTestDb, startTestDb, stopTestDb } from "./dbHelper";

const sendEmail = vi.fn();
vi.mock("@/lib/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/email")>()),
  sendEmail: (...args: unknown[]) => sendEmail(...args),
}));
vi.mock("@sentry/nextjs", () => ({ captureException: vi.fn() }));

type Handler = (req: NextRequest) => Promise<Response>;
const routes: Record<string, Handler> = {};
let auth: typeof import("@/lib/auth");
let User: typeof import("@/models/User").default;
let Category: typeof import("@/models/Category").default;
let RefreshToken: typeof import("@/models/RefreshToken").default;

const EMAIL = "asha@test.dev";
const PASSWORD = "password123";
const COOLDOWN_PASSED_MS = 2 * 60 * 1000;

beforeAll(async () => {
  await startTestDb();
  await (await import("@/lib/db")).connectDB();
  auth = await import("@/lib/auth");
  User = (await import("@/models/User")).default;
  Category = (await import("@/models/Category")).default;
  RefreshToken = (await import("@/models/RefreshToken")).default;
  routes.register = (await import("@/app/api/auth/register/route")).POST;
  routes.login = (await import("@/app/api/auth/login/route")).POST;
  routes["verify-email"] = (await import("@/app/api/auth/verify-email/route")).POST;
  routes["forgot-password"] = (await import("@/app/api/auth/forgot-password/route")).POST;
  routes["reset-password"] = (await import("@/app/api/auth/reset-password/route")).POST;
  routes["email-change/request"] = (await import("@/app/api/auth/email-change/request/route")).POST;
  routes["email-change/confirm"] = (await import("@/app/api/auth/email-change/confirm/route")).POST;
});

afterAll(async () => {
  await stopTestDb();
});

afterEach(async () => {
  sendEmail.mockReset();
  await clearTestDb();
});

function post(route: string, body: unknown, cookie = "") {
  return routes[route](
    new NextRequest(`http://localhost/api/auth/${route}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    })
  );
}

const register = () => post("register", { email: EMAIL, password: PASSWORD });
const login = (password = PASSWORD) => post("login", { email: EMAIL, password, rememberMe: true });

/** The 6-digit code in the most recent email. */
function lastCode(): string {
  const { text } = sendEmail.mock.calls.at(-1)![0] as { text: string };
  return text.match(/\b\d{6}\b/)![0];
}

/** Makes the last code look old enough that another may be sent. */
async function passCooldown() {
  const user = await User.findOne({ email: EMAIL });
  await User.updateOne(
    { email: EMAIL },
    { verifyOtpExpiresAt: new Date(user!.verifyOtpExpiresAt!.getTime() - COOLDOWN_PASSED_MS) }
  );
}

async function expectNoSession(res: Response) {
  expect(res.headers.getSetCookie()).toEqual([]);
  expect(await RefreshToken.countDocuments()).toBe(0);
}

describe("sign-up when the code can't be emailed (B18)", () => {
  it("leaves nothing behind, and the same address can try again", async () => {
    sendEmail.mockRejectedValueOnce(new Error("SMTP down"));
    expect((await register()).status).toBe(500);
    expect(await User.countDocuments()).toBe(0);
    expect(await Category.countDocuments()).toBe(0);

    expect((await register()).status).toBe(201);
    expect(await Category.countDocuments()).toBe(4);
  });
});

describe("signing in before the email is verified (B19)", () => {
  it("is refused without a session until the code is entered", async () => {
    await register();
    const refused = await login();
    expect(refused.status).toBe(403);
    expect((await refused.json()).code).toBe("EMAIL_NOT_VERIFIED");
    await expectNoSession(refused);

    expect((await post("verify-email", { email: EMAIL, otp: lastCode() })).status).toBe(200);
    expect((await login()).status).toBe(200);
  });

  it("emails a new, working code once the last one is over a minute old", async () => {
    await register();
    await login();
    expect(sendEmail).toHaveBeenCalledTimes(1);

    await passCooldown();
    await login();
    expect(sendEmail).toHaveBeenCalledTimes(2);
    expect((await post("verify-email", { email: EMAIL, otp: lastCode() })).status).toBe(200);
  });

  it("says so when that code can't be sent, and the next try sends one", async () => {
    await register();
    await passCooldown();
    sendEmail.mockRejectedValueOnce(new Error("SMTP down"));
    const failed = await login();
    expect(failed.status).toBe(502);
    await expectNoSession(failed);

    expect((await login()).status).toBe(403);
    expect(sendEmail).toHaveBeenCalledTimes(3);
  });

  it("a wrong password reveals nothing and sends nothing", async () => {
    await register();
    await passCooldown();
    const res = await login("wrong-password");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Invalid email or password" });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("a disabled account is told it's disabled, not sent a code", async () => {
    await register();
    await passCooldown();
    await User.updateOne({ email: EMAIL }, { disabledAt: new Date() });
    expect((await (await login()).json()).code).toBe("ACCOUNT_DISABLED");
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("resetting the password with an emailed code also verifies the email", async () => {
    await register();
    await post("forgot-password", { email: EMAIL });
    const reset = await post("reset-password", { email: EMAIL, otp: lastCode(), newPassword: "new-password1" });
    expect(reset.status).toBe(200);
    expect((await login("new-password1")).status).toBe(200);
  });

  // Accounts from before this check may still be signed in with an address that was never real.
  it("changing to an address with an emailed code verifies the account", async () => {
    await register();
    const user = await User.findOne({ email: EMAIL });
    const cookie = `${auth.COOKIE_NAME}=${await auth.signJWT({ sub: String(user!._id), email: EMAIL, role: "user" })}`;
    const newEmail = "asha.new@test.dev";
    expect((await post("email-change/request", { email: newEmail }, cookie)).status).toBe(200);
    expect((await post("email-change/confirm", { otp: lastCode() }, cookie)).status).toBe(200);
    expect((await post("login", { email: newEmail, password: PASSWORD })).status).toBe(200);
  });
});
