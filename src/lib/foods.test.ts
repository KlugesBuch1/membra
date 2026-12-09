import { describe, expect, it } from "vitest";
import { foodById, foodServing, foods, searchFoods } from "./foods";

describe("food library", () => {
  it("contains a broad local catalog", () => {
    expect(foods.length).toBeGreaterThan(70);
    expect(new Set(foods.map((food) => food.id)).size).toBe(foods.length);
  });

  it("finds a food by a partial name", () => {
    const results = searchFoods("chick");
    expect(results.some((food) => food.name === "Chicken breast")).toBe(true);
    expect(results[0].name.toLowerCase()).toContain("chick");
  });

  it("prioritizes exact names", () => {
    expect(searchFoods("banana")[0].name).toBe("Banana");
  });

  it("returns an empty list when nothing matches", () => {
    expect(searchFoods("zzzzzz")).toEqual([]);
  });

  it("scales a serving from per-100-gram values", () => {
    const banana = foodById.get("banana");
    expect(banana).toBeDefined();
    const serving = foodServing(banana!, banana!.servingGrams);
    expect(serving.calories).toBeCloseTo(105, 0);
  });
});
