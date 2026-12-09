import { ArrowRight, Search } from "lucide-react";
import { EntryRow } from "../components/EntryRow";
import { useMembra } from "../lib/data";
import { formatDateLong, todayKey } from "../lib/date";
import {
  dayNutrients,
  entriesForDate,
  formatCalories,
  formatNutrientValue,
  mealLabels,
  microDefinitions,
  percent,
} from "../lib/nutrition";
import type { LogEntry, MealType } from "../lib/types";

const featuredMicros = ["fiber", "sodium", "calcium", "iron"] as const;

export function Today({
  onAdd,
  onSearch,
  onCapture,
  onOpenEntry,
  onOpenDiary,
  onOpenMicros,
}: {
  onAdd: (meal?: MealType) => void;
  onSearch: () => void;
  onCapture: () => void;
  onOpenEntry: (entry: LogEntry) => void;
  onOpenDiary: () => void;
  onOpenMicros: () => void;
}) {
  const { data } = useMembra();
  if (!data) return null;

  const date = todayKey();
  const entries = entriesForDate(data.entries, date);
  const totals = dayNutrients(entries);
  const targets = data.settings.targets;
  const remaining = targets.calories - totals.calories;
  const over = remaining < 0;
  const progress = Math.min(100, Math.max(0, percent(totals.calories, targets.calories)));

  const macros = [
    { key: "protein" as const, label: "Protein" },
    { key: "carbs" as const, label: "Carbs" },
    { key: "fat" as const, label: "Fat" },
  ];

  const previewEntries = entries.length > 6 ? entries.slice(-6) : entries;

  return (
    <div className="page page--today">
      <header className="page-head">
        <div>
          <span className="eyebrow">{formatDateLong(date)}</span>
          <h1>Today</h1>
        </div>
        <button type="button" className="icon-button" aria-label="Search foods" onClick={onSearch}>
          <Search size={20} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </header>

      <section className={over ? "energy is-over" : "energy"} aria-label="Energy budget">
        <div className="energy__topline">
          <span className="eyebrow">Daily budget</span>
          <span className="energy__target">{formatCalories(targets.calories)} kcal</span>
        </div>
        <div className="energy__figures">
          <div>
            <span className="energy__number">{formatCalories(totals.calories)}</span>
            <span className="energy__eaten">kcal eaten</span>
          </div>
          <div className="energy__left">
            <span className="energy__left-value">{formatCalories(Math.abs(remaining))}</span>
            <span className="energy__left-label">{over ? "over target" : "left today"}</span>
          </div>
        </div>
        <div className="ruler" aria-hidden="true">
          <span className="ruler__fill" style={{ width: `${progress}%` }} />
          <span className="ruler__ticks" />
        </div>
        <div className="energy__footer">
          <span>{Math.round(percent(totals.calories, targets.calories))}% of target</span>
          <span>
            {entries.length} {entries.length === 1 ? "meal" : "meals"}
          </span>
        </div>
      </section>

      <section className="macros" aria-label="Macronutrients">
        {macros.map((macro) => {
          const value = totals[macro.key];
          const target = targets[macro.key];
          const macroProgress = Math.min(100, Math.max(0, percent(value, target)));
          return (
            <div className={value > target ? "macro is-over" : "macro"} key={macro.key}>
              <div className="macro__top">
                <span>{macro.label}</span>
                <span className="macro__value">
                  {formatNutrientValue(value)}
                  <span>
                    {" "}
                    / {formatNutrientValue(target)}g
                  </span>
                </span>
              </div>
              <div className="macro__track" aria-hidden="true">
                <span style={{ width: `${macroProgress}%` }} />
              </div>
            </div>
          );
        })}
      </section>

      <button type="button" className="capture-card" onClick={onCapture}>
        <span className="capture-card__copy">
          <span className="eyebrow">AI meal scan</span>
          <span className="capture-card__title">Photograph the plate.</span>
          <span className="capture-card__body">
            Your model estimates the food. You check every number before it lands.
          </span>
          <span className="capture-card__action">
            Open the camera
            <ArrowRight size={16} aria-hidden="true" />
          </span>
        </span>
        <span className="capture-card__lens" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </button>

      <section className="section">
        <div className="section__head">
          <h2>Micronutrients</h2>
          <button type="button" className="text-button" onClick={onOpenMicros}>
            All eight
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="micro-grid">
          {featuredMicros.map((key) => {
            const definition = microDefinitions.find((item) => item.key === key)!;
            const value = totals[key];
            const target = targets[key];
            const ratio = percent(value, target);
            const isOver = definition.direction === "limit" && value > target;
            const isMet = definition.direction === "goal" && ratio >= 100;
            return (
              <button
                type="button"
                className={`micro-tile${isOver ? " is-over" : ""}${isMet ? " is-met" : ""}`}
                key={key}
                onClick={onOpenMicros}
                aria-label={`${definition.label}: ${Math.round(ratio)} percent of target`}
              >
                <span className="micro-tile__label">{definition.short}</span>
                <span className="micro-tile__value">
                  {formatNutrientValue(value, definition.decimals)}
                  <small>
                    /{formatNutrientValue(target, definition.decimals)} {definition.unit}
                  </small>
                </span>
                <span className="micro-tile__track" aria-hidden="true">
                  <span style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="section">
        <div className="section__head">
          <h2>The day so far</h2>
          {entries.length > previewEntries.length ? (
            <button type="button" className="text-button" onClick={onOpenDiary}>
              Full diary
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          ) : (
            <span className="section__note">
              {entries.length} {entries.length === 1 ? "meal" : "meals"}
            </span>
          )}
        </div>
        {entries.length === 0 ? (
          <div className="empty-day">
            <span className="empty-day__number">01</span>
            <div>
              <h3>Nothing logged yet</h3>
              <p>A photo, a description or a quick search. Start wherever the meal is.</p>
            </div>
            <button type="button" className="button button--ink button--small" onClick={() => onAdd()}>
              Log a meal
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="entry-list">
            {previewEntries.map((entry) => (
              <EntryRow key={entry.id} entry={entry} onClick={() => onOpenEntry(entry)} />
            ))}
            <button type="button" className="entry-list__all" onClick={onOpenDiary}>
              Open the full diary
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {entries.length > 0 ? (
        <div className="today-footnote">
          <span className="today-footnote__rule" aria-hidden="true" />
          <p>
            {mealLabels[entries[entries.length - 1].meal]} was the last entry.{" "}
            <button type="button" className="inline-button" onClick={() => onAdd()}>
              Add another
            </button>
          </p>
        </div>
      ) : null}
    </div>
  );
}
