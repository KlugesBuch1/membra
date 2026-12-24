import { expect, test } from "@playwright/test";

async function addFood(page: import("@playwright/test").Page, query: string, name: RegExp) {
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__option").filter({ hasText: "Search foods" }).click();
  await page.getByRole("searchbox").fill(query);
  await page.getByRole("button", { name }).first().click();
  await expect(page.getByRole("button", { name: "Add meal" })).toBeVisible();
  await page.getByRole("button", { name: "Add meal" }).click();
  await expect(page.getByRole("status")).toContainText("added");
}

test("a logged food survives a reload and its portion can be adjusted", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();

  await addFood(page, "banana", /Banana/);
  await expect(page.locator(".log-row").filter({ hasText: "Banana" })).toBeVisible();

  await page.reload();
  await expect(page.locator(".log-row").filter({ hasText: "Banana" })).toBeVisible();

  await page.locator(".log-row").filter({ hasText: "Banana" }).click();
  await expect(page.locator(".sheet").getByRole("heading", { name: "Banana" })).toBeVisible();
  await page.getByRole("button", { name: "Adjust portions" }).click();
  const grams = page.getByLabel("Banana grams");
  await grams.fill("236");
  await page.getByRole("button", { name: "Save portions" }).click();
  await expect(page.locator(".detail__energy")).toContainText("210");
});

test("quick numbers and the diary work together", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__option").filter({ hasText: "Quick numbers" }).click();
  await page.getByLabel("What was it?").fill("Cafe lunch");
  await page.getByLabel("Calories").fill("540");
  await page.getByLabel("Protein, g").fill("28");
  await page.getByRole("button", { name: "Log it" }).click();

  await expect(page.locator(".log-row").filter({ hasText: "Cafe lunch" })).toBeVisible();
  await expect(page.locator(".hero")).toContainText("540");
});

test("the add sheet closes with Escape and restores focus", async ({ page }) => {
  await page.goto("/");
  const add = page.getByRole("button", { name: "Log", exact: true });
  await add.focus();
  await add.press("Enter");
  await expect(page.getByRole("heading", { name: "Add a meal", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Add a meal", exact: true })).not.toBeVisible();
  await expect(add).toBeFocused();
});

