import { useLayoutEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { Sheet } from "../components/Sheet";
import { useMembra } from "../lib/data";
import { formatDateLong, todayKey } from "../lib/date";
import { formatWeight, toDisplayWeight, toKilograms, weightUnit } from "../lib/units";


export function WeightSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, upsertWeight, removeWeight, notify } = useMembra();
  const [date, setDate] = useState(todayKey());
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  const units = data?.settings.units ?? "metric";
  const existing = data?.weights.find((weight) => weight.date === date);

  useLayoutEffect(() => {
    if (!open || !data) return;
    const today = todayKey();
    const latest = data.weights.find((weight) => weight.date === today);
    setDate(today);
    setValue(latest ? formatWeight(latest.weightKg, data.settings.units) : "");
    setError("");
  }, [open, data]);

  if (!data) return null;

  const changeDate = (nextDate: string) => {
    setDate(nextDate);
    setError("");
    const stored = data.weights.find((weight) => weight.date === nextDate);
    setValue(stored ? formatWeight(stored.weightKg, units) : "");
  };

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Choose a date first.");
      return;
    }
    const parsed = Number(value.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError("Enter a weight first.");
      return;
    }
    const kg = toKilograms(parsed, units);
    if (kg < 25 || kg > 350) {
      setError(`Enter a weight between ${Math.round(toDisplayWeight(25, units))} and ${Math.round(
        toDisplayWeight(350, units),
      )} ${weightUnit(units)}.`);
      return;
    }
    upsertWeight({ date, weightKg: kg });
    notify("Weight saved.");
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    removeWeight(existing.id);
    notify("Weigh-in removed.");
    onClose();
  };

  return (
    <Sheet
      open={open}
      title="Weight"
      eyebrow="A single number, once a day"
      onClose={onClose}
      footer={
        <div className="sheet-action">
          {existing ? (
            <button type="button" className="button button--ghost button--small" onClick={remove}>
              <Trash2 size={15} aria-hidden="true" />
              Remove
            </button>
          ) : (
            <div className="sheet-action__total">
              <strong>{existing ? "Existing" : "New"}</strong>
              <span>{existing ? formatDateLong(date) : "Weigh-in"}</span>
            </div>
          )}
          <button type="button" className="button button--accent" onClick={save}>
            <Check size={16} aria-hidden="true" />
            {existing ? "Update weight" : "Save weight"}
          </button>
        </div>
      }
    >
      <div className="weight-form">
        <p className="weight-form__lede">
          Day-to-day weight moves with water and food. The trend on the next screen is the useful part.
        </p>

        <label className="field">
          <span className="field-label">Weight in {weightUnit(units)}</span>
          <span className="weight-input">
            <input
              type="number"
              min="1"
              max={units === "imperial" ? 800 : 350}
              step={units === "imperial" ? 0.2 : 0.1}
              inputMode="decimal"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError("");
              }}
              placeholder={toDisplayWeight(72, units).toFixed(1)}
              data-autofocus
            />
            <span>{weightUnit(units)}</span>
          </span>
        </label>

        <label className="field">
          <span className="field-label">Date</span>
          <input
            type="date"
            value={date}
            max={todayKey()}
            onChange={(event) => changeDate(event.target.value)}
          />
        </label>

        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}

        {existing ? (
          <p className="weight-form__existing">
            There is already a weigh-in for this date. Saving replaces it.
          </p>
        ) : null}
      </div>
    </Sheet>
  );
}
