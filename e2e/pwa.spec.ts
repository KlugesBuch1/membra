import { expect, test } from "@playwright/test";

test("the installed shell opens offline", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForTimeout(900);
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  const manifest = await page.evaluate(async () => {
    const response = await fetch("/manifest.webmanifest");
    return response.json();
  });
  expect(manifest.name).toBe("Membra");
  expect(manifest.display).toBe("standalone");

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible();
  await context.setOffline(false);
});
