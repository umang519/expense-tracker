import { test, expect } from "@playwright/test";
import { login } from "./helpers";
import { E2E_EMAIL, E2E_PASSWORD } from "./testUser";

test("change profile, currency, theme, email and password, then sign out", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Settings" }).click();
  const sheet = page.getByRole("dialog");
  const name = page.getByTestId("profile-name");

  // ── Name, including clearing it ──────────────────────────────────────────
  await page.getByRole("button", { name: "Edit profile" }).click();
  await sheet.getByLabel("Name").fill("Asha");
  await sheet.getByRole("button", { name: "Save name" }).click();
  await expect(sheet).toBeHidden();
  await expect(name).toHaveText("Asha");
  await page.getByRole("button", { name: "Edit profile" }).click();
  await sheet.getByLabel("Name").fill("");
  await sheet.getByRole("button", { name: "Save name" }).click();
  await expect(name).toHaveText("Add your name");

  // ── Currency ─────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: /^Currency/ }).click();
  await sheet.getByRole("button", { name: /Euro/ }).click();
  await expect(page.getByRole("button", { name: /^Currency/ })).toContainText("Euro");
  await page.getByRole("button", { name: /^Currency/ }).click();
  await sheet.getByRole("button", { name: /Indian Rupee/ }).click();
  await expect(page.getByRole("button", { name: /^Currency/ })).toContainText("Indian Rupee");

  // ── Theme ────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("button", { name: "Light" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  // ── Email: the code goes out by real email, so those two calls are faked ──
  await page.route("**/api/auth/email-change/request", (route) => route.fulfill({ json: { ok: true } }));
  await page.route("**/api/auth/email-change/confirm", (route) =>
    route.fulfill({ status: 400, json: { error: "Incorrect code" } })
  );
  await page.getByRole("button", { name: /^Email/ }).click();
  await expect(sheet).toContainText(E2E_EMAIL);
  await sheet.getByLabel("New email").fill("new@example.com");
  await sheet.getByRole("button", { name: "Send code" }).click();
  await sheet.getByLabel(/6-digit code/).fill("123456");
  await sheet.getByRole("button", { name: "Change email" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Incorrect code");
  await sheet.getByRole("button", { name: "Close" }).click();

  // ── Password: changed to the same one, so the other specs can still log in ─
  await page.getByRole("button", { name: /^Password/ }).click();
  await sheet.getByLabel("Current password").fill("wrong-password");
  await sheet.getByLabel(/^New password \(/).fill(E2E_PASSWORD);
  await sheet.getByLabel("New password again").fill("something-else");
  await sheet.getByRole("button", { name: "Change password" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("The new passwords don't match");
  await sheet.getByLabel("New password again").fill(E2E_PASSWORD);
  await sheet.getByRole("button", { name: "Change password" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Current password is incorrect");
  await sheet.getByLabel("Current password").fill(E2E_PASSWORD);
  await sheet.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Password changed." })).toBeVisible();

  // ── Deleting needs the word typed out; not carried through here ──────────
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirmDelete = sheet.getByRole("button", { name: "Delete account" });
  await expect(confirmDelete).toBeDisabled();
  await sheet.getByLabel(/to confirm/).fill("DELETE");
  await expect(confirmDelete).toBeEnabled();
  await sheet.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Sign out" }).click();
  await sheet.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL("**/login");
});

test("the evening reminder only shows as on once the server has saved it", async ({ page }) => {
  // The test browser has no push service and always blocks notifications, so
  // stand in for both; what's under test is the switch and our own API calls.
  await page.addInitScript(() => {
    Object.defineProperty(Notification, "permission", { get: () => "granted" });
    let current: unknown = null;
    const subscription = {
      endpoint: "https://push.example.com/abc",
      toJSON: () => ({ keys: { p256dh: "a", auth: "b" } }),
      unsubscribe: async () => {
        current = null;
        return true;
      },
    };
    PushManager.prototype.subscribe = async () => (current = subscription) as never;
    PushManager.prototype.getSubscription = async () => current as never;
  });
  await page.route("**/api/push/vapid-key", (route) => route.fulfill({ json: { publicKey: "AAAA" } }));
  await login(page);
  await page.goto("/settings");
  const reminder = page.getByRole("switch", { name: "Evening reminder" });

  await page.route("**/api/push/subscribe", (route) => route.fulfill({ status: 500, json: {} }));
  await reminder.click();
  await expect(page.getByText("That didn't work. Please try again.")).toBeVisible();
  await expect(reminder).toHaveAttribute("aria-checked", "false");

  await page.unroute("**/api/push/subscribe");
  await reminder.click();
  await expect(reminder).toHaveAttribute("aria-checked", "true");
  await reminder.click();
  await expect(reminder).toHaveAttribute("aria-checked", "false");
});
