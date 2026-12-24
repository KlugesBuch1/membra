import { describe, expect, it } from "vitest";
import { makeBackup, parseBackup } from "./backup";
import { createEmptyData } from "./storage";

describe("backups", () => {
  it("writes a labelled backup", () => {
    const backup = makeBackup(createEmptyData());
    expect(backup.format).toBe("ryuk-backup");
    expect(backup.version).toBe(1);
    expect(backup.data.settings.goal.weightKg).toBe(72);
  });

  it("drops an API key stored by an older version", () => {
    const data = createEmptyData();
    Object.assign(data.settings.ai, { model: "gpt-4o-mini", apiKey: "secret-key" });
    const parsed = parseBackup(JSON.stringify(data));
    expect(parsed.settings.ai.model).toBe("gpt-4o-mini");
    expect(JSON.stringify(parsed)).not.toContain("secret-key");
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

  it("keeps training days and the check date, and opens backups made before them", () => {
    const data = createEmptyData();
    data.trainingDays.push("2026-05-12");
    data.settings.checkFrom = "2026-05-11";
    const parsed = parseBackup(JSON.stringify(makeBackup(data)));
    expect(parsed.trainingDays).toEqual(["2026-05-12"]);
    expect(parsed.settings.checkFrom).toBe("2026-05-11");

    const { trainingDays: _days, ...old } = createEmptyData();
    const opened = parseBackup(JSON.stringify(old));
    expect(opened.trainingDays).toEqual([]);
  });

  it("keeps the chosen journal nutrients, drops unknown ones and defaults when absent", () => {
    const data = createEmptyData();
    const withChoice = (homeNutrients: unknown) =>
      parseBackup(JSON.stringify({ ...data, settings: { ...data.settings, homeNutrients } })).settings.homeNutrients;
    expect(withChoice(["vitaminD", "bogus", "fiber"])).toEqual(["fiber", "vitaminD"]);
    expect(withChoice([])).toEqual([]);
    expect(withChoice(undefined)).toEqual(["fiber", "sodium", "calcium", "iron"]);
  });

  it("rejects broken files", () => {
    expect(() => parseBackup("not json")).toThrow();
    expect(() => parseBackup(JSON.stringify({ format: "ryuk-backup" }))).toThrow();
  });
});
