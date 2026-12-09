import { describe, expect, it } from "vitest";
import {
  addDays,
  dateKey,
  formatDateLong,
  formatDateShort,
  fromDateKey,
  lastNDays,
  relativeDate,
  todayKey,
  weekdayNarrow,
} from "./date";
import { mealForTime } from "./nutrition";

describe("local date keys", () => {
  it("formats a local date without drifting through UTC", () => {
    expect(dateKey(new Date(2026, 4, 12, 23, 30))).toBe("2026-05-12");
    expect(dateKey(new Date(2026, 0, 1, 0, 15))).toBe("2026-01-01");
  });

  it("round-trips a key at midday", () => {
    const date = fromDateKey("2026-12-31");
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(31);
  });

  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("builds a trailing date range", () => {
    expect(lastNDays("2026-05-03", 4)).toEqual(["2026-04-30", "2026-05-01", "2026-05-02", "2026-05-03"]);
  });

  it("labels today and yesterday", () => {
    const today = todayKey();
    expect(relativeDate(today)).toBe("Today");
    expect(relativeDate(addDays(today, -1))).toBe("Yesterday");
  });

  it("formats readable dates", () => {
    expect(formatDateLong("2026-05-12")).toBe("Tuesday, 12 May");
    expect(formatDateShort("2026-05-12")).toBe("Tue 12 May");
    expect(weekdayNarrow("2026-05-12")).toBe("Tu");
  });
});

describe("meal suggestions", () => {
  it("picks a meal from the local hour", () => {
    expect(mealForTime(new Date(2026, 4, 12, 8))).toBe("breakfast");
    expect(mealForTime(new Date(2026, 4, 12, 13))).toBe("lunch");
    expect(mealForTime(new Date(2026, 4, 12, 19))).toBe("dinner");
    expect(mealForTime(new Date(2026, 4, 12, 22))).toBe("snack");
  });
});
