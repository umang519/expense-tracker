import { test, expect } from "@playwright/test";
import { login, enterAmount } from "./helpers";

test("offline strip counts waiting expenses, sits above the header, and clears after syncing", async ({ page, context }) => {
  await login(page);
  await page.getByRole("button", { name: "Add expense" }).click();
  // A category no other test logs to: a second entry on the same day asks about merging instead.
  await page.getByRole("button", { name: "Extras", exact: true }).click();
  await enterAmount(page, "75");

  await context.setOffline(true);
  await expect(page.getByText("You're offline", { exact: true })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Add expense" }).click();

  const strip = page.getByText("You're offline. 1 expense will sync when you're back.");
  await expect(strip).toBeVisible();
  const stripBox = await strip.boundingBox();
  const headerBox = await page.locator("header").first().boundingBox();
  expect(headerBox!.y).toBeGreaterThanOrEqual(stripBox!.y + stripBox!.height);

  const synced = page.waitForResponse((res) => res.url().includes("/api/expenses") && res.request().method() === "POST");
  await context.setOffline(false);
  expect((await synced).status()).toBe(201);
  await expect(strip).toBeHidden();
  await expect(page.getByText(/^Syncing/)).toBeHidden();
});
