import { expect, test } from "@playwright/test";

const estimate = {
  title: "Chicken rice bowl",
  meal: "lunch",
  confidence: "high",
  note: "The dressing and oil are estimated.",
  items: [
    {
      name: "Grilled chicken",
      grams: 150,
      calories: 248,
      protein: 46,
      carbs: 0,
      fat: 5,
      fiber: 0,
      sodium: 110,
      potassium: 380,
      calcium: 15,
      iron: 1,
      vitaminC: 0,
      vitaminD: 0,
    },
    {
      name: "White rice",
      grams: 180,
      calories: 234,
      protein: 5,
      carbs: 51,
      fat: 1,
      fiber: 1,
      sodium: 2,
      potassium: 60,
      calcium: 10,
      iron: 0.6,
      vitaminC: 0,
      vitaminD: 0,
    },
    {
      name: "Avocado",
      grams: 70,
      calories: 112,
      protein: 1.4,
      carbs: 6,
      fat: 10.3,
      fiber: 4.7,
      sodium: 5,
      potassium: 340,
      calcium: 8,
      iron: 0.4,
      vitaminC: 7,
      vitaminD: 0,
    },
  ],
};

test("connects a BYOK model, reviews an estimate and logs it", async ({ page }) => {
  let requestBody: Record<string, unknown> | null = null;
  await page.route("**/api/ai/chat", async (route) => {
    requestBody = route.request().postDataJSON();
    await new Promise((resolve) => setTimeout(resolve, 250));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ message: { content: JSON.stringify(estimate) } }],
      }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__capture").click();
  await expect(page.getByRole("heading", { name: "New meal" })).toBeVisible();

  await page.getByRole("button", { name: "Connect a model", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Connect a model" })).toBeVisible();
  await page.getByRole("textbox", { name: "Model", exact: true }).fill("google/gemini-2.5-flash");
  await page.getByLabel(/^API key/).fill("sk-test");
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page.getByRole("heading", { name: "New meal" })).toBeVisible();
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "meal.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  await expect(page.locator(".capture-photo--filled img")).toBeVisible();
  await page.getByLabel("Add context").fill("Chicken, white rice and avocado. Homemade dressing.");
  await page.getByRole("button", { name: "Estimate", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Estimating" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Check the plate" })).toBeVisible({ timeout: 10000 });
  expect(requestBody).not.toBeNull();
  expect(JSON.stringify(requestBody)).toContain("Chicken, white rice and avocado");
  expect(JSON.stringify(requestBody)).toContain("data:image/jpeg;base64");
  expect(requestBody).toMatchObject({ model: "google/gemini-2.5-flash", reasoning: true });

  await expect(page.getByLabel("Meal name")).toHaveValue("Chicken rice bowl");
  await expect(page.getByLabel("Grams for ingredient 1")).toHaveValue("150");
  await page.getByLabel("Grams for ingredient 1").fill("180");
  await page.getByRole("button", { name: "Log meal" }).click();

  await expect(page.getByRole("status")).toContainText("added");
  await expect(page.locator(".log-row").filter({ hasText: "Chicken rice bowl" })).toBeVisible();
  await page.locator(".log-row").filter({ hasText: "Chicken rice bowl" }).click();
  await expect(page.getByRole("heading", { name: "Meal detail" })).toBeVisible();
  await expect(page.getByText("AI estimate", { exact: false })).toBeVisible();
  await expect(page.locator(".estimate-note")).toBeVisible();
});

test("connects DeepSeek with reasoning and leaves it off for other models", async ({ page }) => {
  let requestBody: Record<string, unknown> | null = null;
  await page.route("**/api/ai/chat", async (route) => {
    requestBody = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(estimate) } }] }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByLabel("Provider").selectOption("deepseek");
  await expect(page.getByRole("textbox", { name: "Base URL" })).toHaveValue("https://api.deepseek.com");
  await expect(page.getByRole("textbox", { name: "Model", exact: true })).toHaveValue("deepseek-flash");
  await page.getByLabel(/^API key/).fill("sk-deepseek");
  await page.getByRole("button", { name: "Save model" }).click();
  await expect(page.locator(".ai-status")).toContainText("deepseek-flash · reasoning");

  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__capture").click();
  await page.getByLabel("Add context").fill("Oatmeal with blueberries.");
  await page.getByRole("button", { name: "Estimate", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check the plate" })).toBeVisible();
  expect(requestBody).toMatchObject({
    baseUrl: "https://api.deepseek.com",
    model: "deepseek-flash",
    reasoning: true,
  });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "You", exact: true }).click();
  await page.getByRole("button", { name: "Manage", exact: true }).click();
  await page.getByRole("switch", { name: "Think before answering" }).click();
  await page.getByRole("button", { name: "Save model" }).click();
  await expect(page.locator(".ai-status")).not.toContainText("reasoning");

  await page.getByRole("button", { name: "Journal", exact: true }).click();
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__capture").click();
  await page.getByLabel("Add context").fill("Oatmeal with blueberries.");
  await page.getByRole("button", { name: "Estimate", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check the plate" })).toBeVisible();
  expect(requestBody).toMatchObject({ model: "deepseek-flash", reasoning: false });
});

test("keeps a failed estimate out of the diary and can retry", async ({ page }) => {
  let fail = true;
  await page.route("**/api/ai/chat", async (route) => {
    if (fail) {
      await route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({ error: "The provider rejected the request." }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(estimate) } }] }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__capture").click();
  await page.getByRole("button", { name: "Connect a model", exact: true }).click();
  await page.getByRole("textbox", { name: "Model", exact: true }).fill("google/gemini-2.5-flash");
  await page.getByLabel(/^API key/).fill("sk-test");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByLabel("Add context").fill("A bowl of rice and chicken.");
  await page.getByRole("button", { name: "Estimate", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Estimate failed" })).toBeVisible();
  await expect(page.locator(".capture-error > p").first()).toContainText("The provider rejected the request.");
  await page.keyboard.press("Escape");
  await expect(page.locator(".log-row")).toHaveCount(0);

  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.locator(".add-menu__capture").click();
  fail = false;
  await page.getByLabel("Add context").fill("A bowl of rice and chicken.");
  await page.getByRole("button", { name: "Estimate", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check the plate" })).toBeVisible();
});
