import { expect, test } from "@playwright/test";

test("starts dark and remembers the chosen theme", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: "Light", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("switches the design and remembers it", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-design", "ledger");

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: "Gaunt", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-design", "gaunt");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#000000");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-design", "gaunt");
});

test("falls back to the default when the saved design no longer exists", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("membra:design", "gone"));
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-design", "ledger");
});
