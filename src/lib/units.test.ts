import { describe, expect, it } from "vitest";
import {
  centimetersFromFeet,
  formatWeight,
  heightParts,
  toDisplayWeight,
  toKilograms,
  trimNumber,
  weightUnit,
} from "./units";

describe("weight and height units", () => {
  it("keeps kilograms unchanged", () => {
    expect(toDisplayWeight(72, "metric")).toBe(72);
    expect(weightUnit("metric")).toBe("kg");
  });

  it("converts kilograms to pounds and back", () => {
    const pounds = toDisplayWeight(72, "imperial");
    expect(pounds).toBeCloseTo(158.7, 1);
    expect(toKilograms(pounds, "imperial")).toBeCloseTo(72, 5);
    expect(formatWeight(72, "imperial")).toBe("158.7");
  });

  it("splits centimeters into feet and inches", () => {
    expect(heightParts(180)).toEqual({ feet: 5, inches: 10.9 });
    expect(centimetersFromFeet(5, 10.9)).toBeCloseTo(179.8, 0);
  });

  it("trims trailing zeros in a readable number", () => {
    expect(trimNumber(0.25)).toBe("0.3");
    expect(trimNumber(2.0)).toBe("2");
    expect(trimNumber(10.5)).toBe("10.5");
  });
});
