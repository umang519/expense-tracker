import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("add a transaction, change it to an investment, see it in reports, then delete it", async ({ page }) => {
  await login(page);

  // Opened first so its yearly totals are cached before anything is added.
  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByTestId("year-total")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Major transactions" })).toBeHidden();

  await page.getByRole("link", { name: "Transactions" }).click();
  await expect(page.getByText("No transactions yet")).toBeVisible();

  await page.getByRole("button", { name: "Add transaction" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Save transaction" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Enter an amount above 0");
  await sheet.getByLabel(/^Amount/).fill("55000");
  await sheet.getByLabel("Description").fill("New laptop");
  await sheet.getByRole("button", { name: "Save transaction" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId("transactions-spent")).toHaveText("₹55,000");

  const row = page.locator("li").filter({ hasText: "New laptop" });
  await row.getByRole("button", { name: "More options" }).click();
  await row.getByRole("button", { name: "Edit" }).click();
  await sheet.getByRole("button", { name: "Invested" }).click();
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect(sheet).toBeHidden();
  await expect(row).toContainText("Invested");
  await expect(page.getByTestId("transactions-spent")).toHaveText("₹0");

  await page.getByRole("link", { name: "Reports" }).click();
  await expect(page.getByRole("heading", { name: "Major transactions" })).toBeVisible();

  await page.getByRole("link", { name: "Transactions" }).click();
  await row.getByRole("button", { name: "More options" }).click();
  await row.getByRole("button", { name: "Delete" }).click();
  const deleted = page.waitForResponse(
    (res) => res.url().includes("/api/transactions/") && res.request().method() === "DELETE"
  );
  await row.getByRole("button", { name: "Delete", exact: true }).click();
  expect((await deleted).ok()).toBe(true);
  await expect(page.getByText("No transactions yet")).toBeVisible();
});
