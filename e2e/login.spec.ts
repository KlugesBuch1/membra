import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("asks for the password once and guards the AI endpoint", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Log in to Ryuk" })).toBeVisible();
  expect((await page.request.post("/api/ai/chat", { data: {} })).status()).toBe(401);

  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert")).toHaveText("Wrong password.");

  await page.getByLabel("Password").fill("e2e-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  expect((await page.request.post("/api/ai/chat", { data: {} })).status()).toBe(400);

  const checked = page.waitForResponse("**/api/login");
  await page.reload();
  expect((await checked).status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
});
