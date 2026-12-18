import { Sheet } from "../components/Sheet";
import { useMembra } from "../lib/data";
import { dayTotals } from "../lib/nutrition";
import { relativeDate } from "../lib/date";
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
  const { data } = useMembra();
  if (!data) return null;
  const totals = dayTotals(data, date);
  const targets = data.settings.targets;

  return (
    <Sheet
      open={open}
      title="Micronutrients"
      eyebrow={relativeDate(date)}
      onClose={onClose}
    >
      <div className="micro-sheet">
        <p className="micro-sheet__lede">
          Values are estimates from your food entries. Targets are general references, not medical advice.
        </p>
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
                <div className="micro-sheet__row-foot">
                  <span>{definition.direction === "limit" ? "Upper guide" : "Daily target"}</span>
                  <span className={over ? "is-over" : ""}>{Math.round(Math.max(0, ratio))}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
