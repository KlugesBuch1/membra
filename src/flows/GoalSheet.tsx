import { useLayoutEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Check, Minus } from "lucide-react";
import { Sheet } from "../components/Sheet";
import { useMembra } from "../lib/data";
import { calculateTargets, formatCalories, formatNutrientValue, microDefinitions, microTargets } from "../lib/nutrition";
import {
  centimetersFromFeet,
  heightParts,
  toDisplayRate,
  toDisplayWeight,
  toKilograms,
  toKilogramsPerWeek,
  trimNumber,
  weightUnit,
} from "../lib/units";
import type { Activity, GoalKind, GoalProfile, Sex } from "../lib/types";

const activities: { value: Activity; label: string }[] = [
  { value: "low", label: "Mostly seated" },
  { value: "light", label: "Light movement" },
  { value: "moderate", label: "Active most days" },
  { value: "high", label: "Hard training" },
];

const aims: { value: GoalKind; label: string; icon: typeof Minus }[] = [
  { value: "lose", label: "Lose", icon: ArrowDownRight },
  { value: "maintain", label: "Maintain", icon: Minus },
  { value: "gain", label: "Gain", icon: ArrowUpRight },
];

function parseNumber(value: string): number {
  return Number(value.replace(",", "."));
}

export function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, updateSettings, notify } = useMembra();
  const units = data?.settings.units ?? "metric";
  const unit = weightUnit(units);

  const [aim, setAim] = useState<GoalKind>("maintain");
  const [sex, setSex] = useState<Sex>("unspecified");
  const [activity, setActivity] = useState<Activity>("light");
  const [weight, setWeight] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [feet, setFeet] = useState("");
  const [inches, setInches] = useState("");
  const [age, setAge] = useState("");
  const [rate, setRate] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [fiber, setFiber] = useState("");
  const [error, setError] = useState("");
  // Macros as last set by hand; a calorie change rescales from here so rounding never drifts.
  const [base, setBase] = useState({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });

  useLayoutEffect(() => {
    if (!open || !data) return;
    const profile = data.settings.goal;
    const targets = data.settings.targets;
    const imperialHeight = heightParts(profile.heightCm);
    setAim(profile.kind);
    setSex(profile.sex);
    setActivity(profile.activity);
    setWeight(trimNumber(toDisplayWeight(profile.weightKg, data.settings.units), 1));
    setHeightCm(trimNumber(profile.heightCm, 0));
    setFeet(trimNumber(imperialHeight.feet, 0));
    setInches(trimNumber(imperialHeight.inches, 1));
    setAge(String(profile.age));
    setRate(trimNumber(toDisplayRate(profile.rateKgPerWeek, data.settings.units), 2));
    setCalories(String(Math.round(targets.calories)));
    setProtein(String(Math.round(targets.protein)));
    setCarbs(String(Math.round(targets.carbs)));
    setFat(String(Math.round(targets.fat)));
    setFiber(String(Math.round(targets.fiber)));
    setBase({
      calories: targets.calories,
      protein: targets.protein,
      carbs: targets.carbs,
      fat: targets.fat,
      fiber: targets.fiber,
    });
    setError("");
  }, [open, data]);

  if (!data) return null;

  const weightKg = toKilograms(parseNumber(weight), units);
  const heightValue =
    units === "metric"
      ? parseNumber(heightCm)
      : centimetersFromFeet(parseNumber(feet), parseNumber(inches));
  const ageValue = parseNumber(age);
  const rateKg = toKilogramsPerWeek(parseNumber(rate), units);
  const bodyValid =
    weightKg >= 25 &&
    weightKg <= 350 &&
    heightValue >= 120 &&
    heightValue <= 230 &&
    ageValue >= 13 &&
    ageValue <= 100 &&
    ["low", "light", "moderate", "high"].includes(activity);

  const profile: GoalProfile = {
    kind: aim,
    rateKgPerWeek: aim === "maintain" ? 0 : Math.max(0, rateKg),
    weightKg,
    heightCm: heightValue,
    age: ageValue,
    sex,
    activity,
  };
  const suggested = bodyValid ? calculateTargets(profile) : null;

  const chooseAim = (next: GoalKind) => {
    if (next !== "maintain" && parseNumber(rate) <= 0) {
      setRate(trimNumber(toDisplayRate(0.25, units), 2));
    }
    setAim(next);
  };

  const changeCalories = (value: string) => {
    setCalories(value);
    const next = parseNumber(value);
    if (!(next > 0) || !(base.calories > 0)) return;
    const ratio = next / base.calories;
    setProtein(String(Math.round(base.protein * ratio)));
    setCarbs(String(Math.round(base.carbs * ratio)));
    setFat(String(Math.round(base.fat * ratio)));
    setFiber(String(Math.round(base.fiber * ratio)));
  };

  const changeMacro = (key: "protein" | "carbs" | "fat" | "fiber", value: string) => {
    ({ protein: setProtein, carbs: setCarbs, fat: setFat, fiber: setFiber })[key](value);
    setBase({
      calories: parseNumber(calories),
      protein: parseNumber(protein),
      carbs: parseNumber(carbs),
      fat: parseNumber(fat),
      fiber: parseNumber(fiber),
      [key]: parseNumber(value),
    });
  };

  const useSuggestion = () => {
    if (!suggested) return;
    setBase(suggested);
    setCalories(String(suggested.calories));
    setProtein(String(suggested.protein));
    setCarbs(String(suggested.carbs));
    setFat(String(suggested.fat));
    setFiber(String(suggested.fiber));
    setError("");
  };

  const save = () => {
    if (!bodyValid) {
      setError("Check the body fields. Weight, height and age need realistic values.");
      return;
    }
    if (aim !== "maintain" && (!Number.isFinite(rateKg) || rateKg < 0.05 || rateKg > 1.5)) {
      setError(`Choose a weekly rate between 0.1 and ${units === "imperial" ? "3.3 lb" : "1.5 kg"}.`);
      return;
    }
    const manual = {
      calories: parseNumber(calories),
      protein: parseNumber(protein),
      carbs: parseNumber(carbs),
      fat: parseNumber(fat),
      fiber: parseNumber(fiber),
    };
    if (
      !Number.isFinite(manual.calories) ||
      manual.calories < 800 ||
      manual.calories > 6000 ||
      manual.protein < 0 ||
      manual.protein > 400 ||
      manual.carbs < 0 ||
      manual.carbs > 800 ||
      manual.fat < 0 ||
      manual.fat > 300 ||
      manual.fiber < 0 ||
      manual.fiber > 100
    ) {
      setError("Check the daily targets. Calories must be between 800 and 6,000.");
      return;
    }
    const calculated = calculateTargets(profile);
    updateSettings({
      goal: profile,
      targets: {
        ...calculated,
        ...microTargets(manual.calories, sex),
        calories: Math.round(manual.calories),
        protein: Math.round(manual.protein),
        carbs: Math.round(manual.carbs),
        fat: Math.round(manual.fat),
        fiber: Math.round(manual.fiber),
      },
    });
    notify("Daily targets saved.");
    onClose();
  };

  return (
    <Sheet
      open={open}
      title="Daily targets"
      eyebrow="Your day, your numbers"
      onClose={onClose}
      footer={
        <div className="sheet-action">
          <div className="sheet-action__total">
            <strong>{formatCalories(parseNumber(calories) || 0)} kcal</strong>
            <span>Per day</span>
          </div>
          <button type="button" className="button button--accent" onClick={save}>
            <Check size={16} aria-hidden="true" />
            Save targets
          </button>
        </div>
      }
    >
      <div className="goal-form">
        <section className="goal-section">
          <div className="goal-section__head">
            <span className="field-label">Aim</span>
          </div>
          <div className="aim-picker" role="group" aria-label="Aim">
            {aims.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.value}
                  type="button"
                  className={aim === item.value ? "aim-picker__item is-active" : "aim-picker__item"}
                  aria-pressed={aim === item.value}
                  onClick={() => chooseAim(item.value)}
                >
                  <Icon size={17} aria-hidden="true" />
                  {item.label}
                </button>
              );
            })}
          </div>
          {aim !== "maintain" ? (
            <label className="field goal-rate">
              <span className="field-label">Weekly rate in {unit}</span>
              <input
                type="number"
                min={units === "imperial" ? 0.2 : 0.1}
                max={units === "imperial" ? 3.3 : 1.5}
                step={units === "imperial" ? 0.2 : 0.1}
                inputMode="decimal"
                value={rate}
                onChange={(event) => setRate(event.target.value)}
              />
            </label>
          ) : null}
        </section>

        <section className="goal-section">
          <div className="goal-section__head">
            <span className="field-label">Body</span>
            <span>Only used to estimate</span>
          </div>
          <div className="goal-grid">
            <label className="field">
              <span className="field-label">Weight, {unit}</span>
              <input
                type="number"
                min={units === "imperial" ? 55 : 25}
                max={units === "imperial" ? 770 : 350}
                step="0.1"
                inputMode="decimal"
                value={weight}
                onChange={(event) => setWeight(event.target.value)}
              />
            </label>

            {units === "metric" ? (
              <label className="field">
                <span className="field-label">Height, cm</span>
                <input
                  type="number"
                  min="120"
                  max="230"
                  step="1"
                  inputMode="numeric"
                  value={heightCm}
                  onChange={(event) => setHeightCm(event.target.value)}
                />
              </label>
            ) : (
              <div className="field">
                <span className="field-label">Height</span>
                <div className="height-pair">
                  <label>
                    <input
                      type="number"
                      min="4"
                      max="7"
                      step="1"
                      inputMode="numeric"
                      aria-label="Height feet"
                      value={feet}
                      onChange={(event) => setFeet(event.target.value)}
                    />
                    <span>ft</span>
                  </label>
                  <label>
                    <input
                      type="number"
                      min="0"
                      max="11.9"
                      step="0.5"
                      inputMode="decimal"
                      aria-label="Height inches"
                      value={inches}
                      onChange={(event) => setInches(event.target.value)}
                    />
                    <span>in</span>
                  </label>
                </div>
              </div>
            )}

            <label className="field">
              <span className="field-label">Age</span>
              <input
                type="number"
                min="13"
                max="100"
                step="1"
                inputMode="numeric"
                value={age}
                onChange={(event) => setAge(event.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">Activity</span>
              <select value={activity} onChange={(event) => setActivity(event.target.value as Activity)}>
                {activities.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="sex-field">
            <span className="field-label">Sex used for the formula</span>
            <div className="sex-picker" role="group" aria-label="Sex used for the formula">
              {[
                { value: "female" as const, label: "Female" },
                { value: "male" as const, label: "Male" },
                { value: "unspecified" as const, label: "No answer" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={sex === option.value ? "is-active" : ""}
                  aria-pressed={sex === option.value}
                  onClick={() => setSex(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="goal-suggestion">
          <div>
            <span className="eyebrow">Suggested budget</span>
            {suggested ? (
              <>
                <strong>{formatCalories(suggested.calories)} kcal</strong>
                <p>
                  {suggested.protein} g protein · {suggested.carbs} g carbs · {suggested.fat} g fat ·{" "}
                  {suggested.fiber} g fiber
                </p>
              </>
            ) : (
              <p>Finish the body fields to see a suggested daily budget.</p>
            )}
          </div>
          <button
            type="button"
            className="button button--ghost button--small"
            onClick={useSuggestion}
            disabled={!suggested}
          >
            Use suggestion
          </button>
        </section>

        <section className="goal-targets">
          <div className="goal-section__head">
            <span className="field-label">Daily targets</span>
            <span>Editable</span>
          </div>
          <div className="goal-grid goal-grid--targets">
            <label className="field">
              <span className="field-label">Calories</span>
              <input
                type="number"
                min="800"
                max="6000"
                step="10"
                inputMode="numeric"
                value={calories}
                onChange={(event) => changeCalories(event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Protein, g</span>
              <input
                type="number"
                min="0"
                max="400"
                step="1"
                inputMode="numeric"
                value={protein}
                onChange={(event) => changeMacro("protein", event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Carbs, g</span>
              <input
                type="number"
                min="0"
                max="800"
                step="1"
                inputMode="numeric"
                value={carbs}
                onChange={(event) => changeMacro("carbs", event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Fat, g</span>
              <input
                type="number"
                min="0"
                max="300"
                step="1"
                inputMode="numeric"
                value={fat}
                onChange={(event) => changeMacro("fat", event.target.value)}
              />
            </label>
            <label className="field">
              <span className="field-label">Fiber, g</span>
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                inputMode="numeric"
                value={fiber}
                onChange={(event) => changeMacro("fiber", event.target.value)}
              />
            </label>
          </div>
          <div className="goal-micros">
            <span className="field-label">Micronutrients, from calories</span>
            <ul>
              {microDefinitions
                .filter((definition) => definition.key !== "fiber")
                .map((definition) => (
                  <li key={definition.key}>
                    <span>{definition.short}</span>
                    <strong>
                      {formatNutrientValue(
                        microTargets(parseNumber(calories) || 0, sex)[definition.key],
                        definition.decimals,
                      )}{" "}
                      {definition.unit}
                    </strong>
                  </li>
                ))}
            </ul>
          </div>
        </section>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        <p className="goal-note">
          This is an estimate from a standard formula, not medical or dietetic advice. Targets can be edited by hand.
        </p>
      </div>
    </Sheet>
  );
}
