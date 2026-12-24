import { useState } from "react";
import { ChevronLeft, ChevronRight, Dumbbell, Plus } from "lucide-react";
import { EntryRow } from "../components/EntryRow";
import { useRyuk } from "../lib/data";
import {
  addDays,
  dayNumber,
  formatDateLong,
  isToday,
  lastNDays,
  relativeDate,
  todayKey,
  weekdayNarrow,
} from "../lib/date";
import {
  dayNutrients,
  entriesForDate,
  entryNutrients,
  formatCalories,
  formatNutrientValue,
  mealLabels,
  mealOrder,
  microDefinitions,
  percent,
  targetsForDate,
  trainingCalories,
} from "../lib/nutrition";
import type { LogEntry, MealType } from "../lib/types";

const featuredMicros = ["fiber", "sodium", "calcium", "iron"] as const;

const macros = [
  { key: "protein" as const, label: "Protein", kcal: 4 },
  { key: "carbs" as const, label: "Carbs", kcal: 4 },
  { key: "fat" as const, label: "Fat", kcal: 9 },
];

export function Journal({
  date,
  onDateChange,
  onAdd,
  onOpenEntry,
  onOpenMicros,
}: {
  date: string;
  onDateChange: (date: string) => void;
  onAdd: (date: string, meal?: MealType) => void;
  onOpenEntry: (entry: LogEntry) => void;
  onOpenMicros: () => void;
}) {
  const { data, toggleTrainingDay } = useRyuk();
  // The strip keeps the chosen day near the middle until it reaches today.
  const [stripEnd, setStripEnd] = useState(() => todayKey());
  if (!data) return null;

  const today = todayKey();
  const entries = entriesForDate(data.entries, date);
  const totals = dayNutrients(entries);
  const targets = targetsForDate(data, date);
  const isTraining = data.trainingDays.includes(date);
  const trainingExtra = trainingCalories(data.settings.goal);
  const remaining = targets.calories - totals.calories;
  const over = remaining < 0;
  const macroKcal = macros.reduce((sum, macro) => sum + totals[macro.key] * macro.kcal, 0);
  // Segments share the bar by macro kcal; once over target the bar fills and scales down.
  const stackScale = Math.max(targets.calories, macroKcal, 1);
  const days = lastNDays(stripEnd, 7);
  const title = relativeDate(date);

  const pick = (next: string) => {
    if (next > today) return;
    onDateChange(next);
    if (next < days[0] || next > days[days.length - 1]) {
      setStripEnd(addDays(next, 3) > today ? today : addDays(next, 3));
    }
  };
  const shiftWeek = (weeks: number) => {
    const end = addDays(stripEnd, weeks * 7);
    setStripEnd(end > today ? today : end);
  };

  return (
    <div className="page page--journal">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          {title === "Today" || title === "Yesterday" ? (
            <p className="page-head__date">{formatDateLong(date)}</p>
          ) : null}
        </div>
        {!isToday(date) ? (
          <button
            type="button"
            className="button button--outline button--small"
            onClick={() => {
              onDateChange(today);
              setStripEnd(today);
            }}
          >
            Today
          </button>
        ) : null}
      </header>

      <nav className="week" aria-label="Choose a day">
        <button type="button" className="week__arrow" aria-label="Earlier week" onClick={() => shiftWeek(-1)}>
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <div className="week__days">
          {days.map((day) => {
            const dayCalories = dayNutrients(entriesForDate(data.entries, day)).calories;
            const dayTarget = targetsForDate(data, day).calories;
            const fill = Math.min(100, percent(dayCalories, dayTarget));
            return (
              <button
                key={day}
                type="button"
                className={`week__day${day === date ? " is-active" : ""}${day === today ? " is-today" : ""}`}
                onClick={() => pick(day)}
                aria-label={`${formatDateLong(day)}, ${formatCalories(dayCalories)} kcal`}
                aria-pressed={day === date}
              >
                <span>{weekdayNarrow(day)}</span>
                <strong>{dayNumber(day)}</strong>
                <i aria-hidden="true">
                  <b style={{ width: `${fill}%` }} className={dayCalories > dayTarget ? "is-over" : ""} />
                </i>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="week__arrow"
          aria-label="Later week"
          onClick={() => shiftWeek(1)}
          disabled={stripEnd >= today}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </nav>

      <section className={over ? "hero is-over" : "hero"} aria-label="Energy budget">
        <div>
          <span className="hero__label">{over ? "Over budget" : "Left"}</span>
          <div className="hero__number">
            {formatCalories(Math.abs(remaining))}
            <small>kcal</small>
          </div>
          <p className="hero__meta">
            <strong>{formatCalories(totals.calories)}</strong> eaten of {formatCalories(targets.calories)}
          </p>
        </div>
        <button
          type="button"
          className="training-toggle"
          aria-pressed={isTraining}
          onClick={() => toggleTrainingDay(date)}
        >
          <Dumbbell size={17} aria-hidden="true" />
          <strong>Training day</strong>
          <span>+{trainingExtra} kcal</span>
        </button>
        <div
          className="stack"
          role="img"
          aria-label={`${Math.round(percent(totals.calories, targets.calories))}% of daily energy`}
        >
          {macros.map((macro) =>
            totals[macro.key] > 0 ? (
              <span
                key={macro.key}
                className={`is-${macro.key}`}
                style={{ width: `${(totals[macro.key] * macro.kcal * 100) / stackScale}%` }}
              />
            ) : null,
          )}
        </div>
        <div className="macros">
          {macros.map((macro) => {
            const value = totals[macro.key];
            const target = targets[macro.key];
            return (
              <div className={`macro macro--${macro.key}${value > target ? " is-over" : ""}`} key={macro.key}>
                <span className="macro__top">
                  <span className="macro__dot" aria-hidden="true" />
                  {macro.label}
                </span>
                <span className="macro__value">
                  {formatNutrientValue(value)}
                  <small> / {formatNutrientValue(target)}g</small>
                </span>
                <div className="macro__track" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, Math.max(0, percent(value, target)))}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <div className="meals">
        {mealOrder.map((meal) => {
          const mealEntries = entries.filter((entry) => entry.meal === meal);
          const mealCalories = mealEntries.reduce((total, entry) => total + entryNutrients(entry).calories, 0);
          if (mealEntries.length === 0) {
            return (
              <button key={meal} type="button" className="meal-slot" onClick={() => onAdd(date, meal)}>
                <span>{mealLabels[meal]}</span>
                <Plus size={18} aria-hidden="true" />
              </button>
            );
          }
          return (
            <section className="meal" key={meal} aria-label={mealLabels[meal]}>
              <header className="meal__head">
                <h2>{mealLabels[meal]}</h2>
                <span>{formatCalories(mealCalories)} kcal</span>
                <button
                  type="button"
                  className="meal__add"
                  onClick={() => onAdd(date, meal)}
                  aria-label={`Add to ${mealLabels[meal]}`}
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </header>
              <div className="entry-list">
                {mealEntries.map((entry) => (
                  <EntryRow key={entry.id} entry={entry} onClick={() => onOpenEntry(entry)} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section className="section" aria-labelledby="nutrients-heading">
        <div className="section__head">
          <h2 id="nutrients-heading">Nutrients</h2>
          <button type="button" className="text-button" onClick={onOpenMicros}>
            All {microDefinitions.length}
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="coverage-grid">
          {featuredMicros.map((key) => {
            const definition = microDefinitions.find((item) => item.key === key)!;
            const value = totals[key];
            const ratio = percent(value, targets[key]);
            const isOver = definition.direction === "limit" && value > targets[key];
            const isMet = definition.direction === "goal" && ratio >= 100;
            return (
              <div className="coverage-item" key={key}>
                <div>
                  <span>{definition.label}</span>
                  <span className={isOver ? "is-over" : undefined}>
                    {formatNutrientValue(value, definition.decimals)} /{" "}
                    {formatNutrientValue(targets[key], definition.decimals)} {definition.unit}
                  </span>
                </div>
                <span className="coverage-item__track" aria-hidden="true">
                  <span
                    className={isOver ? "is-over" : isMet ? "is-met" : ""}
                    style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
