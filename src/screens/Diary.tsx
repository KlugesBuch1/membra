import { useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { EntryRow } from "../components/EntryRow";
import { useMembra } from "../lib/data";
import {
  addDays,
  dayNumber,
  formatDateLong,
  formatDateNumeric,
  isToday,
  lastNDays,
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
  percent,
} from "../lib/nutrition";
import type { LogEntry, MealType } from "../lib/types";

export function Diary({
  onAdd,
  onOpenEntry,
}: {
  onAdd: (date: string, meal?: MealType) => void;
  onOpenEntry: (entry: LogEntry) => void;
}) {
  const { data } = useMembra();
  const [date, setDate] = useState(todayKey());
  if (!data) return null;

  const entries = entriesForDate(data.entries, date);
  const totals = dayNutrients(entries);
  const targets = data.settings.targets;
  const days = lastNDays(date, 7);
  const canGoForward = date < todayKey();
  const activeMeals = mealOrder.filter((meal) => entries.some((entry) => entry.meal === meal));

  const shiftDate = (daysToShift: number) => {
    const next = addDays(date, daysToShift);
    if (next > todayKey()) return;
    setDate(next);
  };

  return (
    <div className="page page--diary">
      <header className="page-head">
        <div>
          <span className="eyebrow">The daily record</span>
          <h1>Diary</h1>
        </div>
        {!isToday(date) ? (
          <button type="button" className="button button--outline button--small" onClick={() => setDate(todayKey())}>
            Back to today
          </button>
        ) : null}
      </header>

      <section className="date-panel" aria-label="Choose a day">
        <div className="date-panel__top">
          <button
            type="button"
            className="date-arrow"
            aria-label="Previous day"
            onClick={() => shiftDate(-1)}
          >
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <div>
            <span className="eyebrow">{isToday(date) ? "Today" : "Selected day"}</span>
            <strong>{formatDateLong(date)}</strong>
          </div>
          <button
            type="button"
            className="date-arrow"
            aria-label="Next day"
            onClick={() => shiftDate(1)}
            disabled={!canGoForward}
          >
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>

        <div className="date-strip">
          {days.map((day) => (
            <button
              key={day}
              type="button"
              className={day === date ? "date-chip is-active" : "date-chip"}
              onClick={() => setDate(day)}
              aria-label={formatDateLong(day)}
              aria-pressed={day === date}
            >
              <span>{weekdayNarrow(day)}</span>
              <strong>{dayNumber(day)}</strong>
            </button>
          ))}
        </div>
      </section>

      <section className="diary-summary" aria-label="Daily totals">
        <div className="diary-summary__energy">
          <span className="eyebrow">Energy</span>
          <div>
            <strong>{formatCalories(totals.calories)}</strong>
            <span> / {formatCalories(targets.calories)} kcal</span>
          </div>
          <span className="diary-summary__track" aria-hidden="true">
            <span
              style={{ width: `${Math.min(100, Math.max(0, percent(totals.calories, targets.calories)))}%` }}
            />
          </span>
        </div>
        <div className="diary-summary__macros">
          <span>
            <strong>{formatNutrientValue(totals.protein)}</strong> / {formatNutrientValue(targets.protein)}g protein
          </span>
          <span>
            <strong>{formatNutrientValue(totals.carbs)}</strong> / {formatNutrientValue(targets.carbs)}g carbs
          </span>
          <span>
            <strong>{formatNutrientValue(totals.fat)}</strong> / {formatNutrientValue(targets.fat)}g fat
          </span>
        </div>
      </section>

      {entries.length === 0 ? (
        <section className="day-empty">
          <span className="day-empty__mark" aria-hidden="true">—</span>
          <div>
            <h2>Nothing recorded for this day.</h2>
            <p>Pick the meal you want to start with. It takes a few seconds.</p>
          </div>
          <div className="meal-quick">
            {mealOrder.map((meal) => (
              <button key={meal} type="button" onClick={() => onAdd(date, meal)}>
                <Plus size={15} aria-hidden="true" />
                {mealLabels[meal].replace(/s$/, "")}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <div className="diary-meals">
          {activeMeals.map((meal) => {
            const mealEntries = entries.filter((entry) => entry.meal === meal);
            const mealCalories = mealEntries.reduce((total, entry) => total + entryNutrients(entry).calories, 0);
            return (
              <section className="meal-section" key={meal}>
                <header className="meal-section__head">
                  <div>
                    <h2>{mealLabels[meal]}</h2>
                    <span>{formatCalories(mealCalories)} kcal</span>
                  </div>
                  <button
                    type="button"
                    className="meal-add"
                    onClick={() => onAdd(date, meal)}
                    aria-label={`Add to ${mealLabels[meal]}`}
                  >
                    <Plus size={18} aria-hidden="true" />
                  </button>
                </header>
                <div className="entry-list entry-list--diary">
                  {mealEntries.map((entry) => (
                    <EntryRow key={entry.id} entry={entry} onClick={() => onOpenEntry(entry)} />
                  ))}
                </div>
              </section>
            );
          })}

          <section className="add-another">
            <div>
              <Plus size={15} aria-hidden="true" />
              <span>Another meal?</span>
            </div>
            <div className="meal-quick meal-quick--compact">
              {mealOrder.map((meal) => (
                <button key={meal} type="button" onClick={() => onAdd(date, meal)}>
                  {mealLabels[meal].replace(/s$/, "")}
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      <div className="diary-foot">
        <button type="button" className="text-button" onClick={() => onAdd(date)}>
          Add to {isToday(date) ? "today" : formatDateNumeric(date)}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
        <span>Everything stays on this device</span>
      </div>
    </div>
  );
}
