import { afterEach, describe, expect, it, vi } from "vitest";
import { AIError, chatComplete, isAiConfigured, parseMealEstimate, testModel } from "./ai";

const estimateJson = JSON.stringify({
  title: "Chicken bowl",
  meal: "lunch",
  confidence: "high",
  note: "Dressing amount is a guess.",
  items: [
    {
      name: "Grilled chicken",
      grams: 150,
      calories: 248,
      protein: 46,
      carbs: 0,
      fat: 5,
      fiber: 0,
      sugar: 0,
      sodium: 110,
      potassium: 380,
      calcium: 15,
      iron: 1,
      vitaminC: 0,
      vitaminD: 0,
    },
    {
      name: "Rice",
      grams: 180,
      calories: 234,
      protein: 5,
      carbs: 51,
      fat: 1,
      fiber: 1,
      sugar: 0,
      sodium: 2,
      potassium: 60,
      calcium: 10,
      iron: 0.6,
      vitaminC: 0,
      vitaminD: 0,
    },
  ],
});

describe("AI meal parsing", () => {
  it("reads a fenced JSON answer", () => {
    const estimate = parseMealEstimate("```json\n" + estimateJson + "\n```");
    expect(estimate.title).toBe("Chicken bowl");
    expect(estimate.items).toHaveLength(2);
    expect(estimate.items[0].grams).toBe(150);
    expect(estimate.items[0].nutrients.protein).toBe(46);
  });

  it("extracts JSON from surrounding prose", () => {
    const estimate = parseMealEstimate(`Here is the meal:\n${estimateJson}\nThat should help.`);
    expect(estimate.meal).toBe("lunch");
    expect(estimate.confidence).toBe("high");
  });

  it("fills calories from macros when the model leaves them out", () => {
    const estimate = parseMealEstimate(
      JSON.stringify({
        title: "Toast",
        items: [{ name: "Bread", grams: 40, protein: 4, carbs: 20, fat: 1 }],
      }),
    );
    expect(estimate.items[0].nutrients.calories).toBe(105);
  });

  it("clamps bad numbers and drops empty items", () => {
    const estimate = parseMealEstimate(
      JSON.stringify({
        title: "Odd plate",
        items: [
          { name: "Rice", grams: -20, calories: "200", protein: 2 },
          { name: "Air", grams: 100 },
          { name: "", grams: 100, calories: 200 },
        ],
      }),
    );
    expect(estimate.items).toHaveLength(1);
    expect(estimate.items[0].grams).toBe(1);
    expect(estimate.items[0].nutrients.calories).toBe(200);
  });

  it("uses a fallback meal and title", () => {
    const estimate = parseMealEstimate(
      JSON.stringify({
        items: [
          { name: "Oats", grams: 50, calories: 190, protein: 6, carbs: 33, fat: 4 },
          { name: "Milk", grams: 200, calories: 100, protein: 7, carbs: 10, fat: 3 },
        ],
      }),
      "breakfast",
    );
    expect(estimate.meal).toBe("breakfast");
    expect(estimate.title).toContain("Oats");
  });

  it("refuses an answer with no food", () => {
    expect(() => parseMealEstimate(JSON.stringify({ title: "Empty", items: [] }))).toThrow(AIError);
  });

  it("refuses a non-JSON answer", () => {
    expect(() => parseMealEstimate("I cannot see the plate.")).toThrow(AIError);
  });

  it("only calls a model configured with a URL and model name", () => {
    expect(isAiConfigured({ baseUrl: "", model: "", apiKey: "", reasoning: true })).toBe(false);
    expect(
      isAiConfigured({ baseUrl: "https://openrouter.ai/api/v1", model: "google/gemini", apiKey: "", reasoning: true }),
    ).toBe(true);
  });
});

describe("model replies", () => {
  const config = { baseUrl: "https://api.test/v1", model: "deepseek-flash", apiKey: "sk-secret", reasoning: true };

  function mockChat(body: unknown, status = 200) {
    const calls: Record<string, unknown>[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        calls.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
      }),
    );
    return calls;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the reasoning switch with each request", async () => {
    const calls = mockChat({ choices: [{ message: { content: "OK" } }] });
    await chatComplete(config, [{ role: "user", content: "Hi" }]);
    await chatComplete({ ...config, reasoning: false }, [{ role: "user", content: "Hi" }]);
    expect(calls[0]).toMatchObject({ reasoning: true, model: "deepseek-flash" });
    expect(calls[1]).toMatchObject({ reasoning: false });
  });

  it("reads an answer wrapped in code fences", async () => {
    mockChat({
      choices: [
        {
          message: {
            content: [
              { type: "text", text: "```json\n" },
              { type: "text", text: estimateJson },
              { type: "text", text: "\n```" },
            ],
          },
        },
      ],
    });
    const content = await chatComplete(config, [{ role: "user", content: "Hi" }]);
    expect(parseMealEstimate(content).title).toBe("Chicken bowl");
  });

  it("explains a thinking-only answer", async () => {
    mockChat({
      choices: [{ finish_reason: "length", message: { content: "", reasoning_content: "Let me think about rice." } }],
    });
    await expect(chatComplete(config, [{ role: "user", content: "Hi" }])).rejects.toThrow(/Reasoning/);
  });

  it("falls back to a plain test when a reasoning test comes back empty", async () => {
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        call += 1;
        const body =
          call === 1
            ? { choices: [{ finish_reason: "length", message: { content: "", reasoning_content: "Thinking…" } }] }
            : { choices: [{ message: { content: "OK" } }] };
        return new Response(JSON.stringify(body), { status: 200 });
      }),
    );
    const answer = await testModel(config);
    expect(answer).toContain("OK");
    expect(answer).toContain("does not need Reasoning");
    expect(call).toBe(2);
  });

  it("keeps the API key out of provider errors", async () => {
    mockChat({ error: { message: "Invalid key sk-secret passed" } }, 401);
    await expect(chatComplete(config, [{ role: "user", content: "Hi" }])).rejects.toThrow("Invalid key [hidden] passed");
  });
});
