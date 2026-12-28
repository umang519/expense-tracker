import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("set budgets, then add, edit, archive, restore and delete a category", async ({ page }) => {
  await login(page);
  await page.goto("/categories");
  const sheet = page.getByRole("dialog");

  // ── Overall budget ───────────────────────────────────────────────────────
  await page.getByRole("button", { name: "Set a monthly budget" }).click();
  await sheet.getByLabel(/^Amount/).fill("40000");
  await sheet.getByRole("button", { name: "Save budget" }).click();
  await expect(page.getByTestId("overall-budget")).toHaveText("₹40,000");

  // ── Add with a limit ─────────────────────────────────────────────────────
  await page.getByRole("button", { name: "Add category" }).click();
  await sheet.getByRole("button", { name: "Save category" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Give the category a name");
  await sheet.getByLabel("Name").fill("Pets");
  await sheet.getByRole("button", { name: "Cyan" }).click();
  await sheet.getByLabel(/^Monthly limit/).fill("2500");
  await sheet.getByRole("button", { name: "Save category" }).click();
  await expect(sheet).toBeHidden();
  const row = (name: string) => page.locator("li").filter({ hasText: name });
  await expect(row("Pets")).toContainText("₹2,500 limit");
  await expect(page.getByText("Category limits add up to ₹2,500")).toBeVisible();

  // ── Rename and clear the limit ───────────────────────────────────────────
  await row("Pets").getByRole("button", { name: "More options" }).click();
  await row("Pets").getByRole("button", { name: "Edit" }).click();
  await expect(sheet.getByRole("button", { name: "Cyan" })).toHaveAttribute("aria-pressed", "true");
  await sheet.getByLabel("Name").fill("Dog");
  await sheet.getByLabel(/^Monthly limit/).fill("");
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect(row("Dog")).toContainText("No limit");

  // ── With an expense it's archived, and can come back ─────────────────────
  const { categories } = await (await page.request.get("/api/categories")).json();
  const dog = categories.find((c: { name: string }) => c.name === "Dog");
  const created = await page.request.post("/api/expenses", {
    data: { date: "2025-05-10", categoryId: dog._id, amount: 300 },
  });
  const { expense } = await created.json();

  async function remove() {
    await row("Dog").getByRole("button", { name: "More options" }).click();
    await row("Dog").getByRole("button", { name: "Remove" }).click();
    await row("Dog").getByRole("button", { name: "Remove", exact: true }).click();
  }
  await remove();
  await page.getByRole("button", { name: "Restore Dog" }).click();
  await expect(row("Dog")).toContainText("No limit");

  // ── Without one it's deleted ─────────────────────────────────────────────
  await page.request.delete(`/api/expenses/${expense._id}`);
  await remove();
  await expect(row("Dog")).toHaveCount(0);

  await page.getByRole("button", { name: "Change budget" }).click();
  await sheet.getByRole("button", { name: "Remove budget" }).click();
  await expect(page.getByRole("button", { name: "Set a monthly budget" })).toBeVisible();
});
