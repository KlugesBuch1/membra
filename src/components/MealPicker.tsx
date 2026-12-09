import { mealLabels, mealOrder } from "../lib/nutrition";
import type { MealType } from "../lib/types";

export function MealPicker({
  value,
  onChange,
}: {
  value: MealType;
  onChange: (meal: MealType) => void;
}) {
  return (
    <div className="meal-picker" role="group" aria-label="Meal">
      {mealOrder.map((meal) => (
        <button
          key={meal}
          type="button"
          className={value === meal ? "meal-picker__item is-active" : "meal-picker__item"}
          aria-pressed={value === meal}
          onClick={() => onChange(meal)}
        >
          {mealLabels[meal].replace(/s$/, "")}
        </button>
      ))}
    </div>
  );
}
