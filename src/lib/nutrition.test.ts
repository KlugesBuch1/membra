import { describe, expect, it } from "vitest";
import {
  addNutrients,
  calculateTargets,
  microTargets,
  coverageScore,
  dayNutrients,
  emptyNutrients,
  entryNutrients,
  macroPercentages,
  scaleNutrients,
  sumNutrients,
  targetsForDate,
  trainingCalories,
  weeklyWeightChange,
  weightTrendPerWeek,
} from "./nutrition";
import type { GoalProfile, LogEntry, LogItem, Nutrients } from "./types";
import { createEmptyData } from "./storage";

const item: LogItem = {
  id: "chicken",
  name: "Chicken",
  grams: 150,
  per100: {
    calories: 165,
    protein: 31,
    carbs: 0,
    fat: 3.6,
    fiber: 0,
    sodium: 74,
    potassium: 256,
    calcium: 15,
    iron: 1,
    vitaminC: 0,
    vitaminD: 0.1,
  },
};

function entryWith(overrides: Partial<LogEntry> = {}): LogEntry {
  return {
    id: "entry",
    date: "2026-05-12",
    createdAt: "2026-05-12T12:00:00.000Z",
    meal: "lunch",
    title: "Chicken",
    items: [item],
    source: "search",
    ...overrides,
  };
}

describe("nutrient arithmetic", () => {
  it("adds every nutrient without mutating the inputs", () => {
    const first = { ...emptyNutrients(), calories: 100, protein: 10 };
    const second = { ...emptyNutrients(), calories: 50, protein: 5 };
    const result = addNutrients(first, second);
    expect(result.calories).toBe(150);
    expect(result.protein).toBe(15);
    expect(first.calories).toBe(100);
  });

  it("sums an empty list to zeros", () => {
    expect(sumNutrients([]).calories).toBe(0);
  });

  it("scales a portion from per-100-gram values", () => {
    expect(entryNutrients(entryWith()).calories).toBeCloseTo(247.5);
    expect(entryNutrients(entryWith()).protein).toBeCloseTo(46.5);
  });

  it("combines multiple entries for a day", () => {
    const totals = dayNutrients([entryWith(), entryWith({ id: "second" })]);
    expect(totals.calories).toBeCloseTo(495);
  });

  it("leaves nutrients finite when scaling by zero", () => {
    const scaled = scaleNutrients(item.per100, 0);
    expect(scaled.calories).toBe(0);
    expect(Object.values(scaled).every(Number.isFinite)).toBe(true);
  });

  it("calculates macro energy shares", () => {
    const nutrients: Nutrients = { ...emptyNutrients(), protein: 25, carbs: 25, fat: 10 };
    const shares = macroPercentages(nutrients);
    expect(shares.protein).toBeCloseTo(34.5, 1);
    expect(shares.carbs).toBeCloseTo(34.5, 1);
    expect(shares.fat).toBeCloseTo(31, 1);
  });
});

describe("targets", () => {
  const base: GoalProfile = {
    kind: "maintain",
    rateKgPerWeek: 0.25,
    weightKg: 72,
    heightCm: 174,
    age: 30,
    sex: "unspecified",
  };

  it("produces usable default targets", () => {
    const targets = calculateTargets(base);
    expect(targets.calories).toBeGreaterThan(1800);
    expect(targets.calories).toBeLessThan(2600);
    expect(targets.protein).toBe(130);
    expect(targets.fiber).toBe(Math.round((targets.calories / 1000) * 14));
  });

  it("adds training only on marked days", () => {
    expect(trainingCalories({ ...base, weightKg: 80 })).toBe(140);
    const data = createEmptyData();
    data.trainingDays.push("2026-05-12");
    const { calories } = data.settings.targets;
    expect(targetsForDate(data, "2026-05-12").calories).toBe(calories + 120);
    expect(targetsForDate(data, "2026-05-13").calories).toBe(calories);
  });

  it("keeps calories above the safe floor", () => {
    const targets = calculateTargets({
      ...base,
      sex: "female",
      weightKg: 42,
      heightCm: 150,
      age: 65,
      kind: "lose",
      rateKgPerWeek: 1,
    });
    expect(targets.calories).toBeGreaterThanOrEqual(1200);
  });

  it("scales micro targets with calories, within bounds", () => {
    const low = microTargets(2000, "male");
    const high = microTargets(3000, "male");
    expect(high.potassium).toBeGreaterThan(low.potassium);
    expect(high.vitaminC).toBeGreaterThan(low.vitaminC);
    expect(high.fiber).toBe(42);
    expect(high.iron).toBe(low.iron);
    expect(microTargets(9000, "male").sodium).toBe(3500);
  });

  it("uses a higher iron target for women", () => {
    expect(calculateTargets({ ...base, sex: "female" }).iron).toBe(18);
    expect(calculateTargets({ ...base, sex: "male" }).iron).toBe(8);
  });

  it("counts coverage against food-type micros", () => {
    const totals = emptyNutrients();
    const targets = calculateTargets(base);
    totals.fiber = targets.fiber;
    totals.potassium = targets.potassium;
    expect(coverageScore(totals, targets)).toBeCloseTo(2 / 6);
  });
});

describe("weight trends", () => {
  it("returns null when there is not enough data", () => {
    expect(weeklyWeightChange([])).toBeNull();
    expect(weeklyWeightChange([{ date: "2026-05-01", weightKg: 80 }])).toBeNull();
  });

  it("normalizes consecutive weigh-ins to a weekly rate", () => {
    const change = weeklyWeightChange([
      { date: "2026-05-01", weightKg: 80 },
      { date: "2026-05-08", weightKg: 79 },
    ]);
    expect(change).toBeCloseTo(-1);
  });

  it("fits a weekly trend over several weigh-ins", () => {
    const trend = weightTrendPerWeek([
      { date: "2026-05-01", weightKg: 80 },
      { date: "2026-05-08", weightKg: 79.2 },
      { date: "2026-05-15", weightKg: 78.5 },
    ]);
    expect(trend).not.toBeNull();
    expect(trend!).toBeCloseTo(-0.75, 1);
  });

  it("returns null when every weigh-in is on the same day", () => {
    expect(weightTrendPerWeek([{ date: "2026-05-01", weightKg: 80 }])).toBeNull();
  });
});
