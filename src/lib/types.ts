export type Nutrients = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
  potassium: number;
  calcium: number;
  iron: number;
  vitaminC: number;
  vitaminD: number;
};

export type NutrientKey = keyof Nutrients;
export type MacroKey = "protein" | "carbs" | "fat" | "fiber";
export type MicroKey = Exclude<NutrientKey, "calories" | "protein" | "carbs" | "fat">;

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export type EntrySource = "ai" | "search" | "quick";
export type Confidence = "low" | "medium" | "high";

export type Food = {
  id: string;
  name: string;
  category: string;
  servingGrams: number;
  servingLabel: string;
  nutrients: Nutrients;
};

export type LogItem = {
  id: string;
  name: string;
  grams: number;
  per100: Nutrients;
};

export type LogEntry = {
  id: string;
  date: string;
  createdAt: string;
  meal: MealType;
  title: string;
  items: LogItem[];
  source: EntrySource;
  photo?: string;
  note?: string;
  confidence?: Confidence;
};

export type WeightEntry = {
  id: string;
  date: string;
  weightKg: number;
  createdAt: string;
};

export type GoalKind = "lose" | "maintain" | "gain";
export type Sex = "female" | "male" | "unspecified";
export type Activity = "low" | "light" | "moderate" | "high";
export type Units = "metric" | "imperial";

export type GoalProfile = {
  kind: GoalKind;
  rateKgPerWeek: number;
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex;
  activity: Activity;
};

export type AIConfig = {
  baseUrl: string;
  model: string;
  apiKey: string;
  reasoning: boolean;
};

export type Settings = {
  targets: Nutrients;
  goal: GoalProfile;
  units: Units;
  ai: AIConfig;
};

export type AppData = {
  version: 1;
  entries: LogEntry[];
  weights: WeightEntry[];
  recentFoodIds: string[];
  settings: Settings;
};

export type MealEstimateItem = {
  name: string;
  grams: number;
  nutrients: Nutrients;
};

export type MealEstimate = {
  title: string;
  meal: MealType;
  confidence: Confidence;
  items: MealEstimateItem[];
  note?: string;
};
