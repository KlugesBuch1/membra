import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("edits the daily budget, switches units and logs a weight", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "You", exact: true }).click();
  await expect(page.getByRole("heading", { name: "You", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Daily targets" })).toBeVisible();
  await page.getByLabel("Calories", { exact: true }).fill("2400");
  await page.getByLabel("Protein, g").fill("150");
  await page.getByRole("button", { name: "Save targets" }).click();
  await expect(page.locator(".you-budget__number strong")).toHaveText("2,400");

  await page.getByRole("button", { name: "Imperial" }).click();
  await page.getByRole("button", { name: "Trends", exact: true }).click();
  await expect(page.getByText("Dashed line = 2,400 kcal")).toBeVisible();

  await page.getByRole("button", { name: "Log weight" }).click();
  await page.getByLabel(/Weight in lb/).fill("176.4");
  await page.getByRole("button", { name: "Save weight" }).click();
  await page.getByRole("button", { name: "You", exact: true }).click();
  await expect(page.locator(".you-budget__note")).toContainText("176.4 lb");

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Height feet")).toBeVisible();
  await expect(page.getByLabel("Height feet")).toHaveValue("5");
  await expect(page.getByLabel("Weight, lb")).toHaveValue("158.7");
});

test("exports a backup without the key, clears the diary and imports it back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add a meal" }).click();
  await page.locator(".add-menu__option").filter({ hasText: "Quick numbers" }).click();
  await page.getByLabel("What was it?").fill("Backup lunch");
  await page.getByLabel("Calories").fill("420");
  await page.getByRole("button", { name: "Log it" }).click();

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("textbox", { name: "Model", exact: true }).fill("example/model");
  await page.getByLabel(/^API key/).fill("sk-do-not-export");
  await page.getByRole("button", { name: "Save model" }).click();
  await expect(page.locator(".ai-status")).toContainText("example/model");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export a backup/ }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  const text = await readFile(path!, "utf8");
  const backup = JSON.parse(text);
  expect(backup.format).toBe("membra-backup");
  expect(backup.data.entries).toHaveLength(1);
  expect(backup.data.settings.ai.apiKey).toBe("");
  expect(text).not.toContain("sk-do-not-export");

  await page.getByRole("button", { name: /Delete everything/ }).click();
  await expect(page.getByRole("heading", { name: "Delete everything?" })).toBeVisible();
  await page.getByRole("button", { name: "Delete my diary" }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByText("Nothing logged yet")).toBeVisible();

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: /Import a backup/ }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "membra-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await expect(page.getByRole("heading", { name: "Replace this diary?" })).toBeVisible();
  await page.getByRole("button", { name: "Import backup" }).click();
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.locator(".log-row").filter({ hasText: "Backup lunch" })).toBeVisible();
});
