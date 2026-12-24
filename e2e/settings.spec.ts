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
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await expect(page.locator(".intake-chart__target")).toHaveText("2,400");

  await page.getByRole("button", { name: "Log weight" }).click();
  await page.getByLabel(/Weight in lb/).fill("176.4");
  await page.getByRole("button", { name: "Save weight" }).click();
  await expect(page.locator("#weight-heading")).toHaveText("176.4 lb");
  await page.getByRole("button", { name: "You", exact: true }).click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByLabel("Height feet")).toBeVisible();
  await expect(page.getByLabel("Height feet")).toHaveValue("5");
  await expect(page.getByLabel("Weight, lb")).toHaveValue("158.7");
});

test("exports a backup, clears the diary and imports it back", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__option").filter({ hasText: "Quick numbers" }).click();
  await page.getByLabel("What was it?").fill("Backup lunch");
  await page.getByLabel("Calories").fill("420");
  await page.getByRole("button", { name: "Log it" }).click();

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("textbox", { name: "Model", exact: true }).fill("example/model");
  await page.getByRole("button", { name: "Save model" }).click();
  await expect(page.locator(".ai-status")).toContainText("example/model");

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export a backup/ }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(path).not.toBeNull();
  const text = await readFile(path!, "utf8");
  const backup = JSON.parse(text);
  expect(backup.format).toBe("ryuk-backup");
  expect(backup.data.entries).toHaveLength(1);

  await page.getByRole("button", { name: /Delete everything/ }).click();
  await expect(page.getByRole("heading", { name: "Delete everything?" })).toBeVisible();
  await page.getByRole("button", { name: "Delete my diary" }).click();
  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await expect(page.locator(".log-row")).toHaveCount(0);

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: /Import a backup/ }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "ryuk-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(text),
  });
  await expect(page.getByRole("heading", { name: "Replace this diary?" })).toBeVisible();
  await page.getByRole("button", { name: "Import backup" }).click();
  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await expect(page.locator(".log-row").filter({ hasText: "Backup lunch" })).toBeVisible();
});

test("marks a training day and remembers it", async ({ page }) => {
  await page.goto("/");
  const eaten = page.locator(".hero__meta");
  const before = await eaten.textContent();
  await page.getByRole("button", { name: /Training day/ }).click();
  await expect(eaten).not.toHaveText(before!);
  await page.reload();
  await expect(page.getByRole("button", { name: /Training day/ })).toHaveAttribute("aria-pressed", "true");
});

test("chooses which nutrients the journal shows and remembers it", async ({ page }) => {
  await page.goto("/");
  const shown = page.locator(".coverage-item > div > span:first-child");
  await expect(shown).toHaveText(["Fiber", "Sodium", "Calcium", "Iron"]);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("button", { name: "Sodium", exact: true }).click();
  await page.getByRole("button", { name: "Vitamin D", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(shown).toHaveText(["Fiber", "Calcium", "Iron", "Vitamin D"]);
  await page.reload();
  await expect(shown).toHaveText(["Fiber", "Calcium", "Iron", "Vitamin D"]);
});

test("suggests new calories from weekly average weight and applies them", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-05-28T12:00:00"));
  await page.goto("/");
  const nutrients = {
    calories: 2350, protein: 150, carbs: 250, fat: 75, fiber: 30, sodium: 0,
    potassium: 0, calcium: 0, iron: 0, vitaminC: 0, vitaminD: 0,
  };
  const days = Array.from({ length: 21 }, (_, index) => `2026-05-${String(4 + index).padStart(2, "0")}`);
  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "ryuk-backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        weights: days.map((date, index) => ({ date, weightKg: 80 - Math.floor(index / 7) * 0.2 + ((index % 7) - 3) * 0.3 })),
        entries: days.map((date) => ({ date, meal: "lunch", items: [{ name: "Day", grams: 100, per100: nutrients }] })),
        settings: { targets: nutrients, goal: { kind: "lose", rateKgPerWeek: 0.5, weightKg: 80, heightCm: 180, age: 25, sex: "male" } },
      }),
    ),
  });
  await page.getByRole("button", { name: "Import backup" }).click();
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  const check = page.locator(".weekly-check");
  await expect(check).toContainText("79.60 kg");
  await check.getByRole("button", { name: "Lower to 2,200 kcal" }).click();
  await expect(check).toContainText("Next check on Monday, 15 Jun");
  await page.getByRole("button", { name: "You", exact: true }).click();
  await expect(page.locator(".you-budget__number strong")).toHaveText("2,200");
});
