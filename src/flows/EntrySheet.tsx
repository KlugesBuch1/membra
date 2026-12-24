import { useLayoutEffect, useState } from "react";
import { Check, PencilLine, Trash2 } from "lucide-react";
import { Sheet } from "../components/Sheet";
import { useRyuk } from "../lib/data";
import { formatTime } from "../lib/date";
import {
  formatCalories,
  formatNutrientValue,
  itemNutrients,
  microDefinitions,
  percent,
  sumNutrients,
} from "../lib/nutrition";
import type { LogEntry, LogItem } from "../lib/types";

export function EntrySheet({
  entry,
  open,
  onClose,
}: {
  entry: LogEntry | null;
  open: boolean;
  onClose: () => void;
}) {
  const { data, updateEntry, removeEntry, notify } = useRyuk();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draft, setDraft] = useState<LogItem[]>([]);

  useLayoutEffect(() => {
    setDraft(entry ? entry.items.map((item) => ({ ...item })) : []);
    setEditing(false);
    setConfirmDelete(false);
  }, [entry?.id]);

  useLayoutEffect(() => {
    if (!open) {
      setEditing(false);
      setConfirmDelete(false);
    }
  }, [open]);

  if (!entry || !data) return null;

  const totals = editing ? sumNutrients(draft.map(itemNutrients)) : sumNutrients(entry.items.map(itemNutrients));
  const targets = data.settings.targets;
  const hasValidItems = draft.every((item) => Number.isFinite(item.grams) && item.grams > 0);

  const setGrams = (id: string, grams: number) => {
    setDraft((current) => current.map((item) => (item.id === id ? { ...item, grams } : item)));
  };

  const save = () => {
    if (!hasValidItems) return;
    updateEntry(entry.id, { items: draft });
    setEditing(false);
    notify("Portions updated.");
  };

  const remove = () => {
    removeEntry(entry.id);
    notify("Meal deleted.");
    onClose();
  };

  const footer = confirmDelete ? (
    <div className="confirm-row">
      <span>Delete this meal?</span>
      <div>
        <button type="button" className="button button--ghost button--small" onClick={() => setConfirmDelete(false)}>
          Keep it
        </button>
        <button type="button" className="button button--danger button--small" onClick={remove}>
          Delete
        </button>
      </div>
    </div>
  ) : editing ? (
    <div className="sheet-action">
      <button type="button" className="button button--ghost" onClick={() => setEditing(false)}>
        Cancel
      </button>
      <button type="button" className="button button--ink" onClick={save} disabled={!hasValidItems}>
        <Check size={17} aria-hidden="true" />
        Save portions
      </button>
    </div>
  ) : (
    <div className="sheet-action sheet-action--split">
      <button type="button" className="button button--ghost button--small" onClick={() => setConfirmDelete(true)}>
        <Trash2 size={16} aria-hidden="true" />
        Delete
      </button>
      <button type="button" className="button button--ink" onClick={() => setEditing(true)}>
        <PencilLine size={16} aria-hidden="true" />
        Adjust portions
      </button>
    </div>
  );

  return (
    <Sheet
      open={open}
      title={entry.title}
      onClose={onClose}
      footer={footer}
    >
      <div className="detail">
        {entry.photo ? <img className="detail__photo" src={entry.photo} alt="" /> : null}

        <div className="detail__head">
          <p>
            {formatTime(entry.createdAt)}
            {entry.source === "ai" ? ", AI estimate" : ""}
          </p>
          <div className="detail__energy">
            <strong>{formatCalories(totals.calories)}</strong>
            <span>kcal</span>
          </div>
        </div>

        <div className="detail__macros">
          <div>
            <span>Protein</span>
            <strong>{formatNutrientValue(totals.protein, 1)} g</strong>
          </div>
          <div>
            <span>Carbs</span>
            <strong>{formatNutrientValue(totals.carbs, 1)} g</strong>
          </div>
          <div>
            <span>Fat</span>
            <strong>{formatNutrientValue(totals.fat, 1)} g</strong>
          </div>
          <div>
            <span>Fiber</span>
            <strong>{formatNutrientValue(totals.fiber, 1)} g</strong>
          </div>
        </div>

        <section className="detail__section">
          <div className="detail-items">
            {entry.items.map((item) => {
              const current = editing ? draft.find((draftItem) => draftItem.id === item.id) ?? item : item;
              const nutrition = itemNutrients(current);
              return (
                <div className="detail-item" key={item.id}>
                  <span className="detail-item__name">
                    <strong>{item.name}</strong>
                    {editing ? (
                      <label className="gram-inline">
                        <span className="sr-only">{item.name} grams</span>
                        <input
                          type="number"
                          min="1"
                          max="5000"
                          step="1"
                          inputMode="decimal"
                          value={Number.isFinite(current.grams) ? current.grams : ""}
                          onChange={(event) => setGrams(item.id, Number(event.target.value))}
                        />
                        <span>g</span>
                      </label>
                    ) : (
                      <small>{formatNutrientValue(item.grams)} g</small>
                    )}
                  </span>
                  <span className="detail-item__energy">{formatCalories(nutrition.calories)} kcal</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="detail__section">
          <div className="detail__section-head">
            <h4>Nutrients</h4>
          </div>
          <div className="detail-micros">
            {microDefinitions.map((definition) => {
              const value = totals[definition.key];
              const target = targets[definition.key];
              const ratio = Math.min(100, percent(value, target));
              const over = definition.direction === "limit" && value > target;
              return (
                <div key={definition.key} className="detail-micro">
                  <span className="detail-micro__label">{definition.label}</span>
                  <span className="detail-micro__value">
                    {formatNutrientValue(value, definition.decimals)} {definition.unit}
                  </span>
                  <span className="detail-micro__track" aria-hidden="true">
                    <span
                      className={over ? "is-over" : ""}
                      style={{ width: `${ratio}%` }}
                    />
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {entry.note ? (
          <p className="detail__note">{entry.note}</p>
        ) : null}
      </div>
    </Sheet>
  );
}
