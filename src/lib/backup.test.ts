import { describe, expect, it } from "vitest";
import { makeBackup, parseBackup } from "./backup";
import { createEmptyData } from "./storage";

describe("backups", () => {
  it("writes a labelled backup without the API key", () => {
    const data = createEmptyData();
    data.settings.ai.apiKey = "secret-key";
    const backup = makeBackup(data);
    expect(backup.format).toBe("membra-backup");
    expect(backup.version).toBe(1);
    expect(backup.data.settings.ai.apiKey).toBe("");
    expect(backup.data.settings.goal.weightKg).toBe(72);
  });

  it("parses the wrapped backup shape", () => {
    const data = createEmptyData();
    data.entries.push({
      id: "entry-1",
      date: "2026-05-12",
      createdAt: "2026-05-12T12:00:00.000Z",
      meal: "lunch",
      title: "Soup",
      source: "quick",
      items: [
        {
          id: "item-1",
          name: "Soup",
          grams: 100,
          per100: {
            calories: 120,
            protein: 4,
            carbs: 18,
            fat: 3,
            fiber: 2,
            sugar: 3,
            sodium: 300,
            potassium: 200,
            calcium: 20,
            iron: 1,
            vitaminC: 2,
            vitaminD: 0,
          },
        },
      ],
    });
    const parsed = parseBackup(JSON.stringify(makeBackup(data)));
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0].title).toBe("Soup");
  });

  it("accepts a plain app state from an older export", () => {
    const data = createEmptyData();
    data.weights.push({
      id: "weight-1",
      date: "2026-05-12",
      weightKg: 72,
      createdAt: "2026-05-12T08:00:00.000Z",
    });
    const parsed = parseBackup(JSON.stringify(data));
    expect(parsed.weights).toHaveLength(1);
  });

  it("rejects broken files", () => {
    expect(() => parseBackup("not json")).toThrow();
    expect(() => parseBackup(JSON.stringify({ format: "membra-backup" }))).toThrow();
  });
});
