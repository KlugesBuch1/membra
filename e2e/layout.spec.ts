import { expect, test } from "@playwright/test";

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

test("the core screens fit a 320 pixel phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.waitForTimeout(300);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");

  for (const tab of ["Progress", "You"] as const) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { name: tab, exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Daily targets" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await expect(page.locator(".sheet").getByRole("heading", { name: "AI model" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__capture").click();
  await expect(page.getByRole("heading", { name: "New meal" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
