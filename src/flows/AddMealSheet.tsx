import { useLayoutEffect, useMemo, useState } from "react";
import { Camera, ChevronRight, PencilLine, Search, Sparkles } from "lucide-react";
import { MealPicker } from "../components/MealPicker";
import { Sheet } from "../components/Sheet";
import { useMembra } from "../lib/data";
import { relativeDate } from "../lib/date";
import {
  commonFoodIds,
  foodById,
  foodServing,
  foods,
  groupCommonFoods,
  searchFoods,
} from "../lib/foods";
import {
  emptyNutrients,
  formatCalories,
  formatNutrientValue,
  mealForTime,
  mealLabels,
} from "../lib/nutrition";
import type { Food, MealType, Nutrients } from "../lib/types";

type Mode = "menu" | "search" | "portion" | "quick";

type AddMealSheetProps = {
  open: boolean;
  date: string;
  initialMeal?: MealType;
  initialMode?: Mode;
  onClose: () => void;
  onOpenCapture: () => void;
};

function MacroPreview({ nutrients }: { nutrients: Nutrients }) {
  return (
    <div className="nutrition-preview">
      <div className="nutrition-preview__energy">
        <strong>{formatCalories(nutrients.calories)}</strong>
        <span>kcal</span>
      </div>
      <div className="nutrition-preview__macros">
        <span>
          <strong>{formatNutrientValue(nutrients.protein)}</strong> protein
        </span>
        <span>
          <strong>{formatNutrientValue(nutrients.carbs)}</strong> carbs
        </span>
        <span>
          <strong>{formatNutrientValue(nutrients.fat)}</strong> fat
        </span>
      </div>
    </div>
  );
}

export function AddMealSheet({
  open,
  date,
  initialMeal,
  initialMode = "menu",
  onClose,
  onOpenCapture,
}: AddMealSheetProps) {
  const { data, addEntry, addRecentFood, notify } = useMembra();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [meal, setMeal] = useState<MealType>(initialMeal ?? mealForTime());
  const [query, setQuery] = useState("");
  const [selectedFood, setSelectedFood] = useState<Food | null>(null);
  const [gramsInput, setGramsInput] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickCalories, setQuickCalories] = useState("");
  const [quickProtein, setQuickProtein] = useState("");
  const [quickCarbs, setQuickCarbs] = useState("");
  const [quickFat, setQuickFat] = useState("");
  const [quickFiber, setQuickFiber] = useState("");

  useLayoutEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setMeal(initialMeal ?? mealForTime());
    setQuery("");
    setSelectedFood(null);
    setGramsInput("");
    setQuickTitle("");
    setQuickCalories("");
    setQuickProtein("");
    setQuickCarbs("");
    setQuickFat("");
    setQuickFiber("");
  }, [open, initialMode, initialMeal]);

  const searchResults = useMemo(() => searchFoods(query), [query]);
  const recentFoods = useMemo(() => {
    const recent = (data?.recentFoodIds ?? [])
      .map((id) => foodById.get(id))
      .filter((food): food is Food => Boolean(food));
    const ids = [...recent.map((food) => food.id)];
    const common = groupCommonFoods(commonFoodIds).filter((food) => !ids.includes(food.id));
    return [...recent, ...common].slice(0, 8);
  }, [data?.recentFoodIds]);

  const grams = Math.max(0, Number(gramsInput) || 0);
  const serving = selectedFood ? foodServing(selectedFood, grams) : emptyNutrients();
  const quickCaloriesNumber = Number(quickCalories) || 0;
  const canQuickAdd = quickCalories.trim() !== "" && quickCaloriesNumber > 0;

  const goBack = () => {
    if (mode === "portion") {
      setMode("search");
      return;
    }
    setMode("menu");
  };

  const selectFood = (food: Food) => {
    setSelectedFood(food);
    setGramsInput(String(food.servingGrams));
    setMode("portion");
  };

  const logFood = () => {
    if (!selectedFood || grams <= 0) return;
    addEntry({
      date,
      meal,
      title: selectedFood.name,
      source: "search",
      items: [
        {
          id: crypto.randomUUID(),
          name: selectedFood.name,
          grams,
          per100: selectedFood.nutrients,
        },
      ],
    });
    addRecentFood(selectedFood.id);
    notify(`${selectedFood.name} added to ${mealLabels[meal].toLowerCase()}.`);
    onClose();
  };

  const logQuick = () => {
    if (!canQuickAdd) return;
    const per100 = emptyNutrients();
    per100.calories = quickCaloriesNumber;
    per100.protein = Math.max(0, Number(quickProtein) || 0);
    per100.carbs = Math.max(0, Number(quickCarbs) || 0);
    per100.fat = Math.max(0, Number(quickFat) || 0);
    per100.fiber = Math.max(0, Number(quickFiber) || 0);
    const title = quickTitle.trim() || "Quick add";
    addEntry({
      date,
      meal,
      title,
      source: "quick",
      items: [{ id: crypto.randomUUID(), name: title, grams: 100, per100 }],
    });
    notify(`${title} added to ${mealLabels[meal].toLowerCase()}.`);
    onClose();
  };

  const title =
    mode === "menu"
      ? "Add a meal"
      : mode === "search"
        ? "Find a food"
        : mode === "portion"
          ? "Portion"
          : "Quick numbers";

  const eyebrow = `${relativeDate(date)} · ${mealLabels[meal]}`;

  const footer =
    mode === "portion" ? (
      <div className="sheet-action">
        <div className="sheet-action__total">
          <strong>{formatCalories(serving.calories)} kcal</strong>
          <span>to {mealLabels[meal].toLowerCase()}</span>
        </div>
        <button
          type="button"
          className="button button--accent"
          onClick={logFood}
          disabled={!selectedFood || grams <= 0}
        >
          Add meal
        </button>
      </div>
    ) : mode === "quick" ? (
      <div className="sheet-action">
        <div className="sheet-action__total">
          <strong>{formatCalories(quickCaloriesNumber)} kcal</strong>
          <span>to {mealLabels[meal].toLowerCase()}</span>
        </div>
        <button type="button" className="button button--accent" onClick={logQuick} disabled={!canQuickAdd}>
          Log it
        </button>
      </div>
    ) : undefined;

  return (
    <Sheet
      open={open}
      title={title}
      eyebrow={eyebrow}
      onClose={onClose}
      onBack={mode !== "menu" ? goBack : undefined}
      footer={footer}
      scrollKey={mode}
    >
      {mode === "menu" ? (
        <div className="add-menu">
          <button
            type="button"
            className="add-menu__capture"
            onClick={onOpenCapture}
            data-autofocus
          >
            <span className="add-menu__capture-copy">
              <span className="eyebrow">Photo or description</span>
              <strong>Estimate a meal</strong>
              <span>Your model turns the plate into editable ingredients.</span>
            </span>
            <span className="add-menu__icon">
              <Camera size={25} strokeWidth={1.7} aria-hidden="true" />
            </span>
          </button>

          <div className="add-menu__options">
            <button
              type="button"
              className="add-menu__option"
              onClick={() => setMode("search")}
            >
              <span className="add-menu__option-icon">
                <Search size={20} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span>
                <strong>Search foods</strong>
                <small>Offline reference values, {foods.length} foods</small>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="add-menu__option" onClick={() => setMode("quick")}>
              <span className="add-menu__option-icon">
                <PencilLine size={20} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span>
                <strong>Quick numbers</strong>
                <small>You already know the calories</small>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          {!data?.settings.ai.model ? (
            <p className="add-menu__note">
              <Sparkles size={15} aria-hidden="true" />
              AI is optional. Connect an OpenAI-compatible model in You.
            </p>
          ) : (
            <p className="add-menu__note">
              <Sparkles size={15} aria-hidden="true" />
              Estimates use {data.settings.ai.model}. Check them before you save.
            </p>
          )}

          <div className="meal-choose">
            <span className="field-label">Meal</span>
            <MealPicker value={meal} onChange={setMeal} />
          </div>
        </div>
      ) : null}

      {mode === "search" ? (
        <div className="food-search">
          <label className="search-field">
            <span className="sr-only">Search foods</span>
            <Search size={19} strokeWidth={1.8} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Chicken, oats, pizza…"
              autoComplete="off"
              data-autofocus
            />
          </label>

          {query.trim() ? (
            <div className="food-results">
              <div className="food-results__head">
                <span className="field-label">Results</span>
                <span>{searchResults.length}</span>
              </div>
              {searchResults.length > 0 ? (
                searchResults.map((food) => {
                  const calories = foodServing(food, food.servingGrams).calories;
                  return (
                    <button
                      key={food.id}
                      type="button"
                      className="food-option"
                      onClick={() => selectFood(food)}
                    >
                      <span className="food-option__main">
                        <strong>{food.name}</strong>
                        <small>
                          {food.category} · {food.servingLabel}
                        </small>
                      </span>
                      <span className="food-option__cal">
                        {formatCalories(calories)}
                        <small> kcal</small>
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="search-empty">
                  <p>No reference food matches “{query}”.</p>
                  <button type="button" className="text-link" onClick={() => setMode("quick")}>
                    Log the calories by hand instead
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="food-results">
              <div className="food-results__head">
                <span className="field-label">{data?.recentFoodIds.length ? "Recent and common" : "Common foods"}</span>
                <span>{recentFoods.length}</span>
              </div>
              {recentFoods.map((food) => {
                const calories = foodServing(food, food.servingGrams).calories;
                return (
                  <button key={food.id} type="button" className="food-option" onClick={() => selectFood(food)}>
                    <span className="food-option__main">
                      <strong>{food.name}</strong>
                      <small>
                        {food.category} · {food.servingLabel}
                      </small>
                    </span>
                    <span className="food-option__cal">
                      {formatCalories(calories)}
                      <small> kcal</small>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {mode === "portion" && selectedFood ? (
        <div className="portion">
          <div className="portion__head">
            <span className="eyebrow">{selectedFood.category}</span>
            <h3>{selectedFood.name}</h3>
            <p>{selectedFood.servingLabel} is {selectedFood.servingGrams} g</p>
          </div>

          <MacroPreview nutrients={serving} />

          <div className="portion__choices">
            {[
              { label: "Half", grams: Math.round(selectedFood.servingGrams / 2) },
              { label: selectedFood.servingLabel, grams: selectedFood.servingGrams },
              { label: "100 g", grams: 100 },
              { label: "Double", grams: selectedFood.servingGrams * 2 },
            ]
              .filter(
                (preset, index, list) =>
                  preset.grams > 0 && list.findIndex((other) => other.grams === preset.grams) === index,
              )
              .map((preset) => (
                <button
                  key={`${preset.label}-${preset.grams}`}
                  type="button"
                  className={grams === preset.grams ? "chip is-active" : "chip"}
                  aria-pressed={grams === preset.grams}
                  onClick={() => setGramsInput(String(preset.grams))}
                >
                  {preset.label}
                </button>
              ))}
          </div>

          <label className="grams-field">
            <span className="field-label">Amount</span>
            <span className="grams-field__control">
              <input
                type="number"
                min="1"
                max="5000"
                inputMode="decimal"
                value={gramsInput}
                onChange={(event) => setGramsInput(event.target.value)}
                data-autofocus
              />
              <span>g</span>
            </span>
          </label>

          <div className="portion__micros">
            <span>
              Fiber <strong>{formatNutrientValue(serving.fiber)} g</strong>
            </span>
            <span>
              Sodium <strong>{formatNutrientValue(serving.sodium)} mg</strong>
            </span>
            <span>
              Iron <strong>{formatNutrientValue(serving.iron, 1)} mg</strong>
            </span>
          </div>

          <div className="meal-choose">
            <span className="field-label">Meal</span>
            <MealPicker value={meal} onChange={setMeal} />
          </div>
        </div>
      ) : null}

      {mode === "quick" ? (
        <div className="quick-form">
          <div className="quick-form__intro">
            <span className="eyebrow">No searching required</span>
            <p>Log the number you know. Macros can stay blank.</p>
          </div>

          <label className="field">
            <span className="field-label">What was it?</span>
            <input
              type="text"
              value={quickTitle}
              onChange={(event) => setQuickTitle(event.target.value)}
              placeholder="Coffee shop lunch"
              maxLength={80}
              data-autofocus
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span className="field-label">Calories</span>
              <input
                type="number"
                min="1"
                inputMode="numeric"
                value={quickCalories}
                onChange={(event) => setQuickCalories(event.target.value)}
                placeholder="0"
              />
            </label>
            <label className="field">
              <span className="field-label">Protein, g</span>
              <input
                type="number"
                min="0"
                step="0.1"
                inputMode="decimal"
                value={quickProtein}
                onChange={(event) => setQuickProtein(event.target.value)}
                placeholder="0"
              />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span className="field-label">Carbs, g</span>
              <input
                type="number"
                min="0"
                step="0.1"
                inputMode="decimal"
                value={quickCarbs}
                onChange={(event) => setQuickCarbs(event.target.value)}
                placeholder="0"
              />
            </label>
            <label className="field">
              <span className="field-label">Fat, g</span>
              <input
                type="number"
                min="0"
                step="0.1"
                inputMode="decimal"
                value={quickFat}
                onChange={(event) => setQuickFat(event.target.value)}
                placeholder="0"
              />
            </label>
          </div>

          <label className="field">
            <span className="field-label">Fiber, g</span>
            <input
              type="number"
              min="0"
              step="0.1"
              inputMode="decimal"
              value={quickFiber}
              onChange={(event) => setQuickFiber(event.target.value)}
              placeholder="0"
            />
          </label>

          <div className="meal-choose">
            <span className="field-label">Meal</span>
            <MealPicker value={meal} onChange={setMeal} />
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
