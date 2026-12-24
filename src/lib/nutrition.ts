import type {
  AppData,
  GoalProfile,
  LogEntry,
  LogItem,
  MealType,
  MicroKey,
  NutrientKey,
  Nutrients,
  Settings,
  Sex,
} from "./types";

export const nutrientKeys: NutrientKey[] = [
  "calories",
  "protein",
  "carbs",
  "fat",
  "fiber",
  "sodium",
  "potassium",
  "calcium",
  "iron",
  "vitaminC",
  "vitaminD",
];

export const microDefinitions: {
  key: MicroKey;
  label: string;
  short: string;
  unit: string;
  decimals: number;
  direction: "goal" | "limit";
}[] = [
  { key: "fiber", label: "Fiber", short: "Fiber", unit: "g", decimals: 0, direction: "goal" },
  { key: "sodium", label: "Sodium", short: "Sodium", unit: "mg", decimals: 0, direction: "limit" },
  { key: "potassium", label: "Potassium", short: "Potassium", unit: "mg", decimals: 0, direction: "goal" },
  { key: "calcium", label: "Calcium", short: "Calcium", unit: "mg", decimals: 0, direction: "goal" },
  { key: "iron", label: "Iron", short: "Iron", unit: "mg", decimals: 1, direction: "goal" },
  { key: "vitaminC", label: "Vitamin C", short: "Vit. C", unit: "mg", decimals: 0, direction: "goal" },
  { key: "vitaminD", label: "Vitamin D", short: "Vit. D", unit: "µg", decimals: 1, direction: "goal" },
];

export const mealLabels: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snacks",
};

export const mealOrder: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export function emptyNutrients(): Nutrients {
  return {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sodium: 0,
    potassium: 0,
    calcium: 0,
    iron: 0,
    vitaminC: 0,
    vitaminD: 0,
  };
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  const result = emptyNutrients();
  for (const key of nutrientKeys) {
    result[key] = a[key] + b[key];
  }
  return result;
}

export function sumNutrients(items: Nutrients[]): Nutrients {
  return items.reduce(addNutrients, emptyNutrients());
}

export function scaleNutrients(nutrients: Nutrients, factor: number): Nutrients {
  const result = emptyNutrients();
  for (const key of nutrientKeys) {
    result[key] = nutrients[key] * factor;
  }
  return result;
}

export function itemNutrients(item: LogItem): Nutrients {
  return scaleNutrients(item.per100, item.grams / 100);
}

export function entryNutrients(entry: LogEntry): Nutrients {
  return sumNutrients(entry.items.map(itemNutrients));
}

export function entriesForDate(entries: LogEntry[], date: string): LogEntry[] {
  return entries
    .filter((entry) => entry.date === date)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function dayNutrients(entries: LogEntry[]): Nutrients {
  return sumNutrients(entries.map(entryNutrients));
}

export function dayTotals(data: AppData, date: string): Nutrients {
  return dayNutrients(entriesForDate(data.entries, date));
}

export function percent(value: number, target: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return 0;
  return (value / target) * 100;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// One hour of ordinary lifting: 3.5 MET less the 1 MET of rest already counted, less the
// 28% the body claws back elsewhere (Careau 2021).
export function trainingCalories(goal: GoalProfile): number {
  return Math.floor((goal.weightKg * 2.5 * 0.72) / 10) * 10;
}

export function targetsForDate(data: AppData, date: string): Nutrients {
  const { targets, goal } = data.settings;
  if (!data.trainingDays.includes(date)) return targets;
  const extra = trainingCalories(goal);
  return { ...targets, calories: targets.calories + extra, carbs: targets.carbs + Math.round(extra / 4) };
}

// Resting burn times this: a seated day (1.2) plus about 8,000 steps, kept below the 1.4+
// measured in sedentary adults. Training is added per day by trainingCalories.
const dailyActivityFactor = 1.3;

export function calorieFloor(sex: Sex): number {
  return sex === "male" ? 1500 : 1200;
}

export function calculateTargets(goal: GoalProfile): Nutrients {
  const base =
    10 * goal.weightKg +
    6.25 * goal.heightCm -
    5 * goal.age +
    (goal.sex === "male" ? 5 : goal.sex === "female" ? -161 : -78);
  const rateAdjustment =
    goal.kind === "maintain" ? 0 : (goal.kind === "lose" ? -1 : 1) * goal.rateKgPerWeek * 7700 / 7;
  const calories = Math.round(clamp((base * dailyActivityFactor + rateAdjustment) / 10, calorieFloor(goal.sex) / 10, 450) * 10);
  const protein = Math.round(goal.weightKg * (goal.kind === "lose" ? 2 : 1.8));
  const fat = Math.round((calories * 0.3) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));

  return { calories, protein, carbs, fat, ...microTargets(calories, goal.sex) };
}

// Micro targets for someone training hard most days: they rise with intake, within sane bounds.
export function microTargets(calories: number, sex: Sex): Omit<Nutrients, "calories" | "protein" | "carbs" | "fat"> {
  const per = (perKcal: number, min: number, max: number) => Math.round(clamp(calories * perKcal, min, max));
  return {
    fiber: Math.round((calories / 1000) * 14),
    sodium: per(1, 2300, 3500),
    potassium: per(1.6, 3400, 6000),
    calcium: per(0.4, 1000, 1500),
    // Iron stays at the reference intake: more is not better.
    iron: sex === "male" ? 8 : sex === "female" ? 18 : 14,
    vitaminC: per(0.05, 90, 250),
    vitaminD: 25,
  };
}

export function defaultSettings(): Settings {
  const goal: GoalProfile = {
    kind: "maintain",
    rateKgPerWeek: 0.25,
    weightKg: 72,
    heightCm: 174,
    age: 30,
    sex: "unspecified",
  };
  return {
    targets: calculateTargets(goal),
    goal,
    checkFrom: "",
    units: "metric",
    homeNutrients: ["fiber", "sodium", "calcium", "iron"],
    ai: {
      baseUrl: "https://openrouter.ai/api/v1",
      model: "",
      reasoning: true,
    },
  };
}

export function mealForTime(date = new Date()): MealType {
  const hour = date.getHours();
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

export function macroPercentages(nutrients: Nutrients): { protein: number; carbs: number; fat: number } {
  const proteinCalories = nutrients.protein * 4;
  const carbCalories = nutrients.carbs * 4;
  const fatCalories = nutrients.fat * 9;
  const total = proteinCalories + carbCalories + fatCalories;
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return {
    protein: (proteinCalories / total) * 100,
    carbs: (carbCalories / total) * 100,
    fat: (fatCalories / total) * 100,
  };
}

export function formatNutrientValue(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return "0";
  return value.toLocaleString("en-GB", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCalories(value: number): string {
  return Math.round(value).toLocaleString("en-GB");
}

export function coverageScore(totals: Nutrients, targets: Nutrients): number {
  const goalKeys = microDefinitions.filter((definition) => definition.direction === "goal").map((d) => d.key);
  const covered = goalKeys.filter((key) => percent(totals[key], targets[key]) >= 100).length;
  return covered / goalKeys.length;
}

export function averageWeightKg(
  weights: { date: string; weightKg: number }[],
  endDate: string,
  days: number,
): number | null {
  const subset = weights.filter((weight) => weight.date <= endDate).slice(-days);
  if (subset.length === 0) return null;
  return subset.reduce((total, weight) => total + weight.weightKg, 0) / subset.length;
}

export function weeklyWeightChange(weights: { date: string; weightKg: number }[]): number | null {
  if (weights.length < 2) return null;
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const previous = sorted[sorted.length - 2];
  const days = Math.max(
    1,
    (new Date(`${latest.date}T12:00:00`).getTime() - new Date(`${previous.date}T12:00:00`).getTime()) / 86400000,
  );
  return ((latest.weightKg - previous.weightKg) / days) * 7;
}

export function weightTrendPerWeek(weights: { date: string; weightKg: number }[]): number | null {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date)).slice(-30);
  if (sorted.length < 2) return null;
  const start = new Date(`${sorted[0].date}T12:00:00`).getTime();
  const points = sorted.map((weight) => ({
    x: (new Date(`${weight.date}T12:00:00`).getTime() - start) / 86400000,
    y: weight.weightKg,
  }));
  const count = points.length;
  const sumX = points.reduce((total, point) => total + point.x, 0);
  const sumY = points.reduce((total, point) => total + point.y, 0);
  const sumXY = points.reduce((total, point) => total + point.x * point.y, 0);
  const sumXX = points.reduce((total, point) => total + point.x * point.x, 0);
  const denominator = count * sumXX - sumX * sumX;
  if (denominator === 0) return null;
  const slope = (count * sumXY - sumX * sumY) / denominator;
  return Number.isFinite(slope) ? slope * 7 : null;
}

export function nutrientLabel(key: NutrientKey): string {
  if (key === "vitaminC") return "Vitamin C";
  if (key === "vitaminD") return "Vitamin D";
  return key.charAt(0).toUpperCase() + key.slice(1);
}
