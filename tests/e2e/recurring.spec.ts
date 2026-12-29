import { test, expect } from "@playwright/test";
import { login } from "./helpers";

function ymdFromToday(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().substring(0, 10);
}

test("pausing logs an expense that was already due, and says so", async ({ page }) => {
  await login(page);
  // The app has already logged what's due this session, so this one is left waiting.
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("recurring_generated"))).toBe("1");
  const { categories } = await (await page.request.get("/api/categories")).json();
  const startDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
  const created = await page.request.post("/api/recurring", {
    data: { categoryId: categories[0]._id, amount: 321, note: "e2e-gym", frequency: "monthly", startDate },
  });
  const { recurring } = await created.json();

  await page.goto("/recurring");
  const row = page.locator("main li").filter({ hasText: "e2e-gym" });
  await row.getByRole("button", { name: "More options" }).click();
  await row.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText("1 recurring expense auto-logged today")).toBeVisible();
  const expense = page.locator("li").filter({ hasText: "e2e-gym" });
  await expect(expense).toContainText("₹321");

  // Leave nothing for the other specs.
  await page.request.delete(`/api/recurring/${recurring._id}`);
  const { expenses } = await (await page.request.get(`/api/expenses?month=${startDate.slice(0, 7)}`)).json();
  for (const e of expenses) if (e.note === "e2e-gym") await page.request.delete(`/api/expenses/${e._id}`);
});

test("add, pause, resume, edit and delete a recurring expense", async ({ page }) => {
  await login(page);
  await page.goto("/recurring");
  await expect(page.getByText("Nothing recurring yet")).toBeVisible();
  const sheet = page.getByRole("dialog");
  const row = page.locator("main li").filter({ hasText: "House rent" });
  const openMenu = () => row.getByRole("button", { name: "More options" }).click();

  // ── Add ──────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: "Add recurring expense" }).click();
  await sheet.getByRole("button", { name: "Save recurring expense" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Enter an amount above 0");
  await sheet.getByLabel(/^Amount/).fill("15000");
  await sheet.getByRole("button", { name: "Save recurring expense" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Pick a category");
  await sheet.getByRole("button", { name: "Extras" }).click();
  await sheet.getByLabel("Note").fill("House rent");

  await expect(sheet.getByRole("status")).toBeHidden();
  await sheet.getByRole("button", { name: "Weekly" }).click();
  await sheet.getByLabel("Starts").fill(ymdFromToday(-10));
  await expect(sheet.getByRole("status")).toContainText("This also logs 2 past expenses");
  await sheet.getByLabel("Starts").fill(ymdFromToday(3));
  await expect(sheet.getByRole("status")).toBeHidden();
  await sheet.getByRole("button", { name: "Save recurring expense" }).click();
  await expect(sheet).toBeHidden();
  await expect(row).toContainText("Extras · Weekly · next");
  await expect(row).toContainText("₹15,000");
  await expect(page.getByText(/^recurring in /)).toBeVisible();

  // ── Pause and resume ─────────────────────────────────────────────────────
  await openMenu();
  await row.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  await expect(page.getByTestId("recurring-total")).toHaveText("₹0");
  await openMenu();
  await row.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByRole("heading", { name: "Coming up" })).toBeVisible();

  // ── Still editable once its category is archived, and the note can go ────
  const { categories } = await (await page.request.get("/api/categories")).json();
  const extras = categories.find((c: { name: string }) => c.name === "Extras");
  await page.request.patch(`/api/categories/${extras._id}`, { data: { isArchived: true } });
  await page.reload();
  await openMenu();
  await row.getByRole("button", { name: "Edit" }).click();
  await expect(sheet.getByRole("button", { name: "Extras" })).toHaveAttribute("aria-pressed", "true");
  await sheet.getByLabel(/^Amount/).fill("16000");
  await sheet.getByLabel("Note").fill("");
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect(sheet).toBeHidden();
  const renamed = page.locator("main li").filter({ hasText: "Extras" });
  await expect(renamed).toContainText("₹16,000");
  await expect(row).toHaveCount(0);
  await page.request.patch(`/api/categories/${extras._id}`, { data: { isArchived: false } });

  // ── Delete ───────────────────────────────────────────────────────────────
  await renamed.getByRole("button", { name: "More options" }).click();
  await renamed.getByRole("button", { name: "Delete" }).click();
  await renamed.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Nothing recurring yet")).toBeVisible();
});
