import type { Units } from "./types";

const poundsPerKilogram = 2.2046226218;
const centimetersPerInch = 2.54;

export function weightUnit(units: Units): string {
  return units === "imperial" ? "lb" : "kg";
}

export function toDisplayWeight(kg: number, units: Units): number {
  return units === "imperial" ? kg * poundsPerKilogram : kg;
}

export function toKilograms(value: number, units: Units): number {
  return units === "imperial" ? value / poundsPerKilogram : value;
}

export function formatWeight(kg: number, units: Units, decimals = 1): string {
  return toDisplayWeight(kg, units).toLocaleString("en-GB", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function toDisplayRate(kgPerWeek: number, units: Units): number {
  return toDisplayWeight(kgPerWeek, units);
}

export function toKilogramsPerWeek(value: number, units: Units): number {
  return toKilograms(value, units);
}

export function heightParts(cm: number): { feet: number; inches: number } {
  const totalInches = cm / centimetersPerInch;
  const feet = Math.floor(totalInches / 12);
  const inches = Math.round((totalInches - feet * 12) * 10) / 10;
  if (inches >= 12) return { feet: feet + 1, inches: 0 };
  return { feet, inches };
}

export function centimetersFromFeet(feet: number, inches: number): number {
  return (feet * 12 + inches) * centimetersPerInch;
}

export function trimNumber(value: number, decimals = 1): string {
  const rounded = value.toFixed(decimals);
  return rounded.replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1");
}
