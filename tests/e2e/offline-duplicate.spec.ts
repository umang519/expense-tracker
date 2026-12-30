import { test, expect, type Page } from "@playwright/test";
import { login, enterAmount } from "./helpers";

// Nothing else has Travel entries while this runs: expense-crud deletes the one it adds.
const CATEGORY = "Travel";
const today = () => new Date().toLocaleDateString("en-CA");

interface Expense {
  _id: string;
  amount: number;
  categoryId: { name: string };
}

async function travelExpenses(page: Page): Promise<Expense[]> {
  const res = await page.request.get(`/api/expenses?month=${today().slice(0, 7)}`);
  const { expenses } = (await res.json()) as { expenses: Expense[] };
  return expenses.filter((e) => e.categoryId.name === CATEGORY);
}

const travelAmounts = async (page: Page) => (await travelExpenses(page)).map((e) => e.amount).sort((a, b) => a - b);

/** Logs one Travel expense today, then opens the sheet on a second one. */
async function startSecondExpense(page: Page) {
  await login(page);
  const { categories } = await (await page.request.get("/api/categories")).json();
  const categoryId = categories.find((c: { name: string }) => c.name === CATEGORY)._id;
  const added = await page.request.post("/api/expenses", { data: { date: today(), categoryId, amount: 40 } });
  expect(added.status()).toBe(201);
  await page.reload();
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByRole("button", { name: CATEGORY, exact: true }).click();
  await enterAmount(page, "25");
}

const save = (page: Page) => page.getByRole("button", { name: /^add expense$/i }).last().click();
const sheetClosed = (page: Page) => expect(page.getByRole("button", { name: "Close" })).toBeHidden();

test.afterEach(async ({ page, context }) => {
  await context.setOffline(false);
  for (const { _id } of await travelExpenses(page)) await page.request.delete(`/api/expenses/${_id}`);
});

test("a second expense in the same category is saved while offline, and synced later", async ({ page, context }) => {
  await startSecondExpense(page);
  await context.setOffline(true);
  await save(page);
  await sheetClosed(page);

  // Closing the app must not lose it: it survives a full page load.
  await context.setOffline(false);
  await page.reload();
  await expect.poll(() => travelAmounts(page)).toEqual([25, 40]);
});

test("an offline expense whose reply gets lost is still saved only once", async ({ page, context }) => {
  await startSecondExpense(page);
  await context.setOffline(true);
  await save(page);
  await sheetClosed(page);

  // The server saves it, but the phone never hears back, as when the app is closed mid-sync.
  let lostReplies = 0;
  await page.route("**/api/expenses", async (route) => {
    await route.fetch();
    await route.abort();
    lostReplies++;
  });
  await context.setOffline(false);
  await expect.poll(() => lostReplies).toBeGreaterThan(0);
  await page.unroute("**/api/expenses");

  await page.reload();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("et:pendingExpenses"))).toBe("[]");
  expect(await travelAmounts(page)).toEqual([25, 40]);
});

test("going offline while being asked about merging still lets the expense be saved", async ({ page, context }) => {
  await startSecondExpense(page);
  await save(page);
  await expect(page.getByText("already logged on this date")).toBeVisible();
  await context.setOffline(true);

  await page.getByRole("button", { name: /^Merge/ }).click();
  await expect(page.getByText("You're offline, so this can't be merged.")).toBeVisible();
  await page.getByRole("button", { name: "Keep separate" }).click();
  await sheetClosed(page);

  await context.setOffline(false);
  await expect.poll(() => travelAmounts(page)).toEqual([25, 40]);
});

test("editing while offline says so instead of saving forever", async ({ page, context }) => {
  await startSecondExpense(page);
  await page.getByRole("button", { name: "Close" }).click();
  const row = page.locator("li").filter({ hasText: CATEGORY }).filter({ has: page.getByRole("button", { name: "More options" }) });
  await row.getByRole("button", { name: "More options" }).click();
  await row.getByRole("button", { name: /Edit/ }).click();
  await context.setOffline(true);

  const saveChanges = page.getByRole("button", { name: /^save changes$/i });
  await saveChanges.click();
  await expect(page.getByText("You're offline. Changes can be saved once you're back.")).toBeVisible();
  await expect(saveChanges).toBeEnabled();
});
