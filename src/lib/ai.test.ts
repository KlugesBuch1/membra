import { describe, expect, it } from "vitest";
import { AIError, isAiConfigured, parseMealEstimate } from "./ai";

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
    expect(isAiConfigured({ baseUrl: "", model: "", apiKey: "" })).toBe(false);
    expect(isAiConfigured({ baseUrl: "https://openrouter.ai/api/v1", model: "google/gemini", apiKey: "" })).toBe(true);
  });
});
