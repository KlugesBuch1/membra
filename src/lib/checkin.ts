import { addDays, fromDateKey, lastNDays } from "./date";
import {
  averageWeightKg,
  calorieFloor,
  clamp,
  dayNutrients,
  entriesForDate,
  microTargets,
  targetsForDate,
} from "./nutrition";
import type { AppData, GoalProfile, Nutrients, Settings, Sex } from "./types";

const minDays = 4; // Weigh-ins, and logged food days, a week needs before it counts.
const toleranceKg = 0.1;
const maxStep = 150;
const intakeSlack = 100;

export type WeekAverage = { start: string; count: number; averageKg: number | null };

export type WeeklyCheck = {
  weeks: WeekAverage[];
  goalKg: number;
  changeKg: number | null;
} & (
  | { status: "settling"; nextCheck: string }
  | { status: "weigh" | "on-track" | "watch" | "log-food" | "limit" }
  | { status: "intake"; intakeDifference: number }
  | { status: "change"; calories: number }
);

export function weekStart(date: string): string {
  return addDays(date, -((fromDateKey(date).getDay() + 6) % 7));
}

// First week a check may use as its baseline. A new aim skips 7 to 13 days of water weight.
export function nextCheckFrom(settings: Settings, today: string, aimChanged: boolean): string {
  const from = addDays(weekStart(today), aimChanged ? 14 : 0);
  return from > settings.checkFrom ? from : settings.checkFrom;
}

export function rescaleTargets(targets: Nutrients, calories: number, sex: Sex): Nutrients {
  const ratio = calories / targets.calories;
  return {
    ...targets,
    ...microTargets(calories, sex),
    calories,
    protein: Math.round(targets.protein * ratio),
    carbs: Math.round(targets.carbs * ratio),
    fat: Math.round(targets.fat * ratio),
    fiber: Math.round(targets.fiber * ratio),
  };
}

function goalPerWeek(goal: GoalProfile): number {
  if (goal.kind === "maintain") return 0;
  return goal.kind === "lose" ? -goal.rateKgPerWeek : goal.rateKgPerWeek;
}

// Compares the averages of the last three finished Monday-to-Sunday weeks, never single weigh-ins.
export function weeklyCheck(data: AppData, today: string): WeeklyCheck {
  const { goal, targets, checkFrom } = data.settings;
  const goalKg = goalPerWeek(goal);
  const weeks = [-21, -14, -7].map((offset): WeekAverage => {
    const start = addDays(weekStart(today), offset);
    const end = addDays(start, 6);
    const weights = data.weights.filter((weight) => weight.date >= start && weight.date <= end);
    return { start, count: weights.length, averageKg: averageWeightKg(weights, end, 7) };
  });
  const [first, second, third] = weeks.map((week) => (week.count >= minDays ? week.averageKg : null));

  if (weeks[0].start < checkFrom) {
    return { weeks, goalKg, changeKg: null, status: "settling", nextCheck: addDays(checkFrom, 21) };
  }
  if (first === null || second === null || third === null) {
    return { weeks, goalKg, changeKg: null, status: "weigh" };
  }

  const changeKg = (third - first) / 2;
  const result = { weeks, goalKg, changeKg };
  // Rounded so that a miss of exactly the tolerance is not pushed over it by float noise.
  const [earlierMiss, latestMiss] = [second - first, third - second].map((change) =>
    Number((change - goalKg).toFixed(3)),
  );
  if (Math.abs(latestMiss) <= toleranceKg) return { ...result, status: "on-track" };
  if (Math.abs(earlierMiss) <= toleranceKg || earlierMiss > 0 !== latestMiss > 0) {
    return { ...result, status: "watch" };
  }

  const loggedWeek = (start: string) =>
    lastNDays(addDays(start, 6), 7).filter((day) => entriesForDate(data.entries, day).length > 0);
  const loggedWeeks = [loggedWeek(weeks[1].start), loggedWeek(weeks[2].start)];
  if (loggedWeeks.some((days) => days.length < minDays)) return { ...result, status: "log-food" };

  const logged = loggedWeeks.flat();
  const intakeDifference =
    logged.reduce(
      (total, day) =>
        total + dayNutrients(entriesForDate(data.entries, day)).calories - targetsForDate(data, day).calories,
      0,
    ) / logged.length;
  const tooHeavy = latestMiss > 0;
  if (tooHeavy ? intakeDifference > intakeSlack : intakeDifference < -intakeSlack) {
    return { ...result, status: "intake", intakeDifference };
  }

  const mayLower = goal.age >= 18 && third / (goal.heightCm / 100) ** 2 >= 18.5;
  if (tooHeavy && !mayLower) return { ...result, status: "limit" };
  const step = clamp(((goalKg - changeKg) * 7700) / 7, -maxStep, maxStep);
  const calories = clamp(Math.round((targets.calories + step) / 10) * 10, calorieFloor(goal.sex), 6000);
  if (tooHeavy ? calories >= targets.calories : calories <= targets.calories) return { ...result, status: "limit" };
  return { ...result, status: "change", calories };
}
