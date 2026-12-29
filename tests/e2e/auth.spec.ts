import { test, expect } from "@playwright/test";
import { E2E_EMAIL, E2E_PASSWORD } from "./testUser";

// Codes go out by real email, so the calls that send or need one are faked.

test("landing page leads to sign-up, and a new account to its email code", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Know what you can spend today");
  await expect(page.getByRole("figure")).toContainText("₹17,880");
  await page.getByRole("link", { name: "Create a free account" }).first().click();
  await page.waitForURL("**/register");

  await page.route("**/api/auth/register", (route) =>
    route.fulfill({ status: 201, json: { email: "asha+test@example.com" } })
  );
  await page.getByLabel("Email").fill("asha+test@example.com");
  await page.getByLabel(/^Password/).fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("The password needs at least 8 characters");
  await page.getByLabel(/^Password/).fill("long-enough");
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL("**/verify-email?*");
  await expect(page.getByText("asha+test@example.com")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Send a new code in \d+s$/ })).toBeDisabled();
  await page.route("**/api/auth/verify-email", (route) =>
    route.fulfill({ status: 400, json: { error: "Incorrect code" } })
  );
  await page.getByLabel("Code").fill("123456");
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Incorrect code");
});

test("a failed sign-in says why and can be tried again", async ({ page }) => {
  await page.goto("/login");
  const alert = page.getByRole("main").getByRole("alert");
  const submit = page.getByRole("button", { name: "Sign in" });
  await page.getByLabel("Email").fill(E2E_EMAIL);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password");
  await submit.click();
  await expect(alert).toHaveText("Invalid email or password");

  await page.getByLabel("Password", { exact: true }).fill(E2E_PASSWORD);
  await page.route("**/api/auth/login", (route) => route.abort());
  await submit.click();
  await expect(alert).toContainText("You seem to be offline");
  await expect(submit).toBeEnabled();

  await page.unroute("**/api/auth/login");
  await submit.click();
  await page.waitForURL("**/dashboard");
});

test("signing in before verifying the email opens the code screen", async ({ page }) => {
  await page.route("**/api/auth/login", (route) =>
    route.fulfill({ status: 403, json: { error: "Verify your email to sign in.", code: "EMAIL_NOT_VERIFIED" } })
  );
  await page.goto("/login");
  await page.getByLabel("Email").fill("asha+test@example.com");
  await page.getByLabel("Password", { exact: true }).fill("long-enough");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/verify-email?*");
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText("asha+test@example.com")).toBeVisible();
});

test("reset a forgotten password", async ({ page }) => {
  await page.route("**/api/auth/forgot-password", (route) => route.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/reset-password", (route) => route.fulfill({ json: { ok: true } }));
  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.waitForURL("**/forgot-password");
  await page.getByLabel("Email").fill("asha@example.com");
  await page.getByRole("button", { name: "Send code" }).click();
  await expect(page.getByText("If asha@example.com has an account, we've sent it a 6-digit code.")).toBeVisible();
  await page.getByLabel("Code").fill("123456");
  await page.getByLabel(/^New password/).fill("a-new-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("heading", { name: "Password changed" })).toBeVisible();
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.waitForURL("**/login");
});
