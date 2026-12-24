import { describe, expect, it } from "vitest";
import { nextCheckFrom, rescaleTargets, weeklyCheck, weekStart } from "./checkin";
import { addDays } from "./date";
import { emptyNutrients } from "./nutrition";
import { createEmptyData } from "./storage";
import type { AppData, GoalKind } from "./types";

const today = "2026-05-28"; // Thursday; the finished weeks start on 4, 11 and 18 May.
const firstDay = "2026-05-04";

function diary(kind: GoalKind, averages: number[], intakeOffset = 0): AppData {
  const data = createEmptyData();
  data.settings.goal = { ...data.settings.goal, kind, rateKgPerWeek: 0.5, sex: "male" };
  data.settings.targets.calories = 2350;
  averages.forEach((average, week) => {
    for (let day = 0; day < 7; day += 1) {
      const date = addDays(firstDay, week * 7 + day);
      // Daily swings of up to 1.5 kg that cancel out within the week.
      data.weights.push({ id: date, date, createdAt: "", weightKg: average + (day - 3) * 0.5 });
      data.entries.push({
        id: date,
        date,
        createdAt: "",
        meal: "lunch",
        title: "Day",
        source: "quick",
        items: [
          { id: date, name: "Day", grams: 100, per100: { ...emptyNutrients(), calories: 2350 + intakeOffset } },
        ],
      });
    }
  });
  return data;
}

describe("weekly check", () => {
  it("starts weeks on Monday", () => {
    expect(weekStart("2026-05-28")).toBe("2026-05-25");
    expect(weekStart("2026-05-25")).toBe("2026-05-25");
    expect(weekStart("2026-05-31")).toBe("2026-05-25");
  });

  it("uses weekly averages, not single weigh-ins", () => {
    const check = weeklyCheck(diary("lose", [80, 79.5, 79]), today);
    expect(check.weeks.map((week) => week.averageKg)).toEqual([80, 79.5, 79]);
    expect(check.status).toBe("on-track");
  });

  it("ignores the unfinished week", () => {
    const data = diary("lose", [80, 79.5, 79]);
    data.weights.push({ id: "now", date: "2026-05-27", createdAt: "", weightKg: 95 });
    expect(weeklyCheck(data, today).status).toBe("on-track");
  });

  it("lowers or raises calories by at most 150", () => {
    expect(weeklyCheck(diary("lose", [80, 79.8, 79.6]), today)).toMatchObject({ status: "change", calories: 2200 });
    expect(weeklyCheck(diary("lose", [80, 79, 78]), today)).toMatchObject({ status: "change", calories: 2500 });
    expect(weeklyCheck(diary("gain", [80, 80.1, 80.2]), today)).toMatchObject({ status: "change", calories: 2500 });
    expect(weeklyCheck(diary("maintain", [80, 80.12, 80.24]), today)).toMatchObject({
      status: "change",
      calories: 2220,
    });
  });

  it("waits when only the latest week missed", () => {
    expect(weeklyCheck(diary("lose", [80, 79.5, 79.5]), today).status).toBe("watch");
    expect(weeklyCheck(diary("maintain", [80, 80.5, 80]), today).status).toBe("watch");
  });

  it("blames the food log before the target", () => {
    expect(weeklyCheck(diary("lose", [80, 79.8, 79.6], 300), today)).toMatchObject({
      status: "intake",
      intakeDifference: 300,
    });
    expect(weeklyCheck(diary("lose", [80, 79.8, 79.6], -300), today).status).toBe("change");
    const unlogged = diary("lose", [80, 79.8, 79.6]);
    unlogged.entries = unlogged.entries.slice(0, 10);
    expect(weeklyCheck(unlogged, today).status).toBe("log-food");
  });

  it("asks for four weigh-ins in each week", () => {
    const data = diary("lose", [80, 79.8, 79.6]);
    data.weights = data.weights.filter((weight) => weight.date < "2026-05-21");
    expect(weeklyCheck(data, today).status).toBe("weigh");
  });

  it("never lowers below the floor, for minors or when underweight", () => {
    const low = diary("lose", [80, 80, 80], -850);
    low.settings.targets.calories = 1500;
    expect(weeklyCheck(low, today).status).toBe("limit");
    const minor = diary("lose", [80, 80, 80]);
    minor.settings.goal.age = 17;
    expect(weeklyCheck(minor, today).status).toBe("limit");
    expect(weeklyCheck(diary("lose", [55, 55, 55]), today).status).toBe("limit");
  });

  it("waits for new averages after a change, longer after a new aim", () => {
    const data = diary("lose", [80, 79.8, 79.6]);
    expect(nextCheckFrom(data.settings, today, true)).toBe("2026-06-08");
    data.settings.checkFrom = nextCheckFrom(data.settings, today, false);
    expect(weeklyCheck(data, today)).toMatchObject({ status: "settling", nextCheck: "2026-06-15" });
  });

  it("rescales macros with the calories", () => {
    const targets = { ...emptyNutrients(), calories: 2000, protein: 160, carbs: 200, fat: 60, fiber: 30 };
    expect(rescaleTargets(targets, 1900, "male")).toMatchObject({ calories: 1900, protein: 152, carbs: 190, fat: 57 });
  });
});
