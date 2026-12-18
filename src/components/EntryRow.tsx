import { entryNutrients, formatCalories, formatNutrientValue } from "../lib/nutrition";
import { formatTime } from "../lib/date";
import type { LogEntry } from "../lib/types";

export function EntryRow({ entry, onClick }: { entry: LogEntry; onClick: () => void }) {
  const totals = entryNutrients(entry);
  const time = formatTime(entry.createdAt);
  const grams = Math.round(entry.items.reduce((total, item) => total + item.grams, 0));
  const itemNote = entry.items.length === 1 ? `${grams} g` : `${entry.items.length} ingredients`;

  return (
    <button type="button" className="log-row" onClick={onClick}>
      {entry.photo ? (
        <img className="log-row__photo" src={entry.photo} alt="" />
      ) : (
        <span className="log-row__time" aria-hidden="true">
          {time}
        </span>
      )}
      <span className="log-row__main">
        <span className="log-row__title">{entry.title}</span>
        <span className="log-row__meta">
          {entry.photo ? `${time} · ` : ""}
          {itemNote}
        </span>
        <span className="log-row__macros">
          {formatNutrientValue(totals.protein)}p · {formatNutrientValue(totals.carbs)}c ·{" "}
          {formatNutrientValue(totals.fat)}f
        </span>
      </span>
      <span className="log-row__energy">
        <strong>{formatCalories(totals.calories)}</strong>
        <span>kcal</span>
      </span>
    </button>
  );
}
