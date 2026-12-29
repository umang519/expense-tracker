import { test, expect, type Page } from "@playwright/test";

const installButton = (page: Page) => page.getByRole("button", { name: "Install the app" });

/** Test browsers never offer to install, so send the page the event a real one would. */
async function offerInstall(page: Page) {
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        document.title = "install dialog opened";
        window.dispatchEvent(new Event("appinstalled"));
        return { outcome: "accepted" };
      },
    });
    window.dispatchEvent(event);
  });
}

test("Android: installs directly, or shows the steps when the browser can't", async ({ page }) => {
  await page.goto("/");
  await expect(async () => {
    await installButton(page).click();
    await expect(page.getByRole("dialog", { name: "Install Outlay" })).toContainText("⋮ menu", { timeout: 1000 });
  }).toPass();
  await page.keyboard.press("Escape");

  await offerInstall(page);
  await installButton(page).click();
  await expect(page).toHaveTitle("install dialog opened");
  await expect(page.getByText("Outlay is installed.")).toBeVisible();
  await expect(installButton(page)).toBeHidden();
});

test.describe("iPhone", () => {
  test.use({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Version/18.5 Mobile/15E148 Safari/604.1" });
  test("shows the Safari steps", async ({ page }) => {
    await page.goto("/");
    await installButton(page).click();
    await expect(page.getByRole("dialog", { name: "Install Outlay" })).toContainText("Add to Home Screen");
  });
});

test.describe("computer", () => {
  test.use({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36" });
  test("shows the button only once the browser offers to install", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(installButton(page)).toBeHidden();
    await offerInstall(page);
    await expect(installButton(page)).toBeVisible();
  });
});
