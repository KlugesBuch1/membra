import { entryNutrients, formatCalories } from "../lib/nutrition";
import { formatTime } from "../lib/date";
import type { LogEntry } from "../lib/types";

export function EntryRow({ entry, onClick }: { entry: LogEntry; onClick: () => void }) {
  return (
    <button type="button" className="log-row" onClick={onClick}>
      {entry.photo ? (
        <img className="log-row__photo" src={entry.photo} alt="" />
      ) : (
        <span className="log-row__time" aria-hidden="true">
          {formatTime(entry.createdAt)}
        </span>
      )}
      <span className="log-row__title">{entry.title}</span>
      <span className="log-row__energy">
        {formatCalories(entryNutrients(entry).calories)}
        <span className="sr-only"> kcal</span>
      </span>
    </button>
  );
}
