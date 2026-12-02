import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";
import { COOKIE_NAME, signJWT, type UserRole } from "@/lib/auth";

async function visit(path: string, role?: UserRole) {
  const cookie = role
    ? `${COOKIE_NAME}=${await signJWT({ sub: "u1", email: "x@test.dev", role })}`
    : "";
  const req = new NextRequest(`http://localhost${path}`, { headers: cookie ? { cookie } : {} });
  const res = await proxy(req);
  const location = res.headers.get("location");
  return location ? new URL(location).pathname : null;
}

describe("proxy role routing", () => {
  it.each(["/", "/dashboard", "/reports", "/categories", "/transactions", "/settings", "/month/2026-12"])(
    "sends an admin from %s to /admin",
    async (path) => {
      expect(await visit(path, "admin")).toBe("/admin");
    }
  );

  it("lets an admin open /admin and its sub-pages", async () => {
    expect(await visit("/admin", "admin")).toBeNull();
    expect(await visit("/admin/users", "admin")).toBeNull();
  });

  it("sends a normal user away from /admin", async () => {
    expect(await visit("/admin", "user")).toBe("/dashboard");
    expect(await visit("/admin/users", "user")).toBe("/dashboard");
  });

  it("does not treat look-alike paths as admin", async () => {
    // "/administrator" shares the prefix but must not count as the admin area.
    expect(await visit("/administrator", "user")).toBeNull();
    expect(await visit("/administrator", "admin")).toBe("/admin");
  });

  it("sends an anonymous visitor on a protected page to /login", async () => {
    expect(await visit("/admin")).toBe("/login");
    expect(await visit("/dashboard")).toBe("/login");
  });

  it("leaves the public landing page alone for anonymous visitors", async () => {
    expect(await visit("/")).toBeNull();
  });
});
