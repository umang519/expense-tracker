import { test, expect } from "@playwright/test";
import { login } from "./helpers";

test("open a month in reports and share its recap image", async ({ page }) => {
  // Headless Chrome has no share sheet, so stand in for it and record what it is given.
  await page.addInitScript(() => {
    const shared: string[] = [];
    Object.assign(window, { shared });
    Object.assign(navigator, {
      canShare: () => true,
      share: async (data: ShareData) => {
        shared.push(...(data.files ?? []).map((f) => `${f.name} ${f.type} ${f.size > 0}`));
      },
    });
  });
  await login(page);

  const { categories } = await (await page.request.get("/api/categories")).json();
  const created = await page.request.post("/api/expenses", {
    data: { date: "2025-03-10", categoryId: categories[0]._id, amount: 640 },
  });
  expect(created.ok()).toBe(true);
  const { expense } = await created.json();

  await page.goto("/reports");
  while (!(await page.getByText("2025", { exact: true }).isVisible())) {
    await page.getByRole("button", { name: /^Show \d{4}$/ }).first().click();
  }
  await expect(page.getByTestId("year-total")).toHaveText("₹640");
  await expect(page.getByRole("button", { name: "Mar, ₹640" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Share recap" }).click();
  const card = page.getByRole("dialog").getByRole("img");
  await expect(card).toHaveAccessibleName(/March 2025/);
  await expect(card).not.toHaveAccessibleName(/640/); // amounts stay private by default

  await page.getByRole("dialog").getByRole("button", { name: "Share", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { shared: string[] }).shared))
    .toEqual(["outlay-2025-03.png image/png true"]);

  await page.request.delete(`/api/expenses/${expense._id}`);
});
