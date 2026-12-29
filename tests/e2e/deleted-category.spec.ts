import { test, expect } from "@playwright/test";
import mongoose from "mongoose";
import { login } from "./helpers";
import { E2E_EMAIL } from "./testUser";

const NOTE = "e2e-deleted-category";

// The app never deletes a category that has expenses, so the damaged row is written straight to the test database.
test.beforeEach(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
  const user = await mongoose.connection.collection("users").findOne({ email: E2E_EMAIL });
  const now = new Date();
  await mongoose.connection.collection("expenses").insertOne({
    userId: user!._id,
    categoryId: new mongoose.Types.ObjectId(),
    date: new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
    amount: 64,
    note: NOTE,
  });
});

test.afterEach(async () => {
  await mongoose.connection.collection("expenses").deleteMany({ note: NOTE });
  await mongoose.disconnect();
});

test("an expense whose category was deleted is shown, and can be given a new one", async ({ page }) => {
  await login(page);
  const row = page.locator("li").filter({ hasText: NOTE });
  await expect(row).toContainText("Deleted category");
  await expect(row).toContainText("₹64");

  await row.getByRole("button", { name: "More options", exact: true }).click();
  await row.getByRole("button", { name: /Edit/ }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("button", { name: "Travel", exact: true })).toBeVisible();
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Select a category");

  await sheet.getByRole("button", { name: "Travel", exact: true }).click();
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect(sheet).toBeHidden();
  await expect(row).toContainText("Travel");
});
