import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { sendDailyReminderIfDue } = vi.hoisted(() => ({ sendDailyReminderIfDue: vi.fn() }));
vi.mock("@/lib/push", () => ({ sendDailyReminderIfDue }));

import { GET } from "@/app/api/push/send/route";

function call(authorization?: string) {
  return GET(
    new NextRequest("http://localhost/api/push/send", {
      method: "GET",
      headers: authorization === undefined ? {} : { authorization },
    })
  );
}

beforeEach(() => {
  sendDailyReminderIfDue.mockReset();
  sendDailyReminderIfDue.mockResolvedValue({ sent: 0, removed: 0, skipped: false });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/push/send authorization", () => {
  it("401 without or with a wrong secret, 200 with the right one", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret-value");

    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    expect(sendDailyReminderIfDue).not.toHaveBeenCalled();

    expect((await call("Bearer s3cret-value")).status).toBe(200);
    expect(sendDailyReminderIfDue).toHaveBeenCalledTimes(1);
  });

  it("fails closed when CRON_SECRET is unset — 'Bearer undefined' must not trigger a send", async () => {
    vi.stubEnv("CRON_SECRET", undefined);

    expect((await call("Bearer undefined")).status).toBe(401);
    expect((await call("Bearer ")).status).toBe(401);
    expect(sendDailyReminderIfDue).not.toHaveBeenCalled();
  });

  it("fails closed when CRON_SECRET is empty", async () => {
    vi.stubEnv("CRON_SECRET", "");

    expect((await call("Bearer ")).status).toBe(401);
    expect(sendDailyReminderIfDue).not.toHaveBeenCalled();
  });
});
