import { Sheet } from "../components/Sheet";
import { useRyuk } from "../lib/data";
import { dayTotals } from "../lib/nutrition";
import { isToday, relativeDate } from "../lib/date";
import {
  formatNutrientValue,
  microDefinitions,
  percent,
} from "../lib/nutrition";

export function MicroSheet({
  open,
  date,
  onClose,
}: {
  open: boolean;
  date: string;
  onClose: () => void;
}) {
  const { data } = useRyuk();
  if (!data) return null;
  const totals = dayTotals(data, date);
  const targets = data.settings.targets;

  return (
    <Sheet
      open={open}
      title="Nutrients"
      eyebrow={isToday(date) ? undefined : relativeDate(date)}
      onClose={onClose}
    >
      <div className="micro-sheet">
        <div className="micro-sheet__list">
          {microDefinitions.map((definition) => {
            const value = totals[definition.key];
            const target = targets[definition.key];
            const ratio = percent(value, target);
            const over = definition.direction === "limit" && value > target;
            return (
              <div className="micro-sheet__row" key={definition.key}>
                <div className="micro-sheet__row-head">
                  <span>{definition.label}</span>
                  <span>
                    <strong>{formatNutrientValue(value, definition.decimals)}</strong>
                    {" / "}
                    {formatNutrientValue(target, definition.decimals)} {definition.unit}
                  </span>
                </div>
                <span className="micro-sheet__track" aria-hidden="true">
                  <span
                    className={over ? "is-over" : ""}
                    style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
