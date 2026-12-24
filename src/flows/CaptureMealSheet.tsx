import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import {
  AlertTriangle,
  Aperture,
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { AiConnectionForm } from "../components/AiConnectionForm";
import { MealPicker } from "../components/MealPicker";
import { Sheet } from "../components/Sheet";
import { AIError, estimateMeal, isAiConfigured } from "../lib/ai";
import { useRyuk } from "../lib/data";
import { isToday, relativeDate } from "../lib/date";
import { newId } from "../lib/id";
import { preparePhoto, type PreparedPhoto } from "../lib/image";
import {
  formatCalories,
  formatNutrientValue,
  mealForTime,
  mealLabels,
  scaleNutrients,
  sumNutrients,
} from "../lib/nutrition";
import type { MealEstimate, MealType, Nutrients } from "../lib/types";

type Phase = "compose" | "loading" | "review" | "error";

type DraftItem = {
  id: string;
  name: string;
  grams: number;
  nutrients: Nutrients;
  aiGrams: number;
  aiNutrients: Nutrients;
};

// Ingredients under this many kcal (a pinch of salt, herbs) get no slider.
const SLIDER_MIN_KCAL = 10;

function withGrams(item: DraftItem, grams: number): Partial<DraftItem> {
  // Always scale from the model's estimate so repeated drags do not drift.
  return { grams, nutrients: scaleNutrients(item.aiNutrients, grams / item.aiGrams) };
}

function DraftRow({
  item,
  index,
  onChange,
  onRemove,
}: {
  item: DraftItem;
  index: number;
  onChange: (patch: Partial<DraftItem>) => void;
  onRemove: () => void;
}) {
  const sliderMax = Math.max(50, Math.ceil((item.aiGrams * 3) / 10) * 10);
  const sliderStep = sliderMax > 600 ? 5 : 1;
  return (
    <div className="review-item">
      <div className="review-item__main">
        <input
          className="review-item__name"
          type="text"
          value={item.name}
          onChange={(event) => onChange({ name: event.target.value })}
          aria-label={`Ingredient ${index + 1} name`}
          maxLength={100}
        />
        <label className="review-item__amount">
          <span className="sr-only">Grams for ingredient {index + 1}</span>
          <input
            type="number"
            min="1"
            max="5000"
            inputMode="decimal"
            value={item.grams}
            onChange={(event) => {
              const next = Number(event.target.value);
              if (Number.isFinite(next) && next > 0) onChange(withGrams(item, next));
            }}
          />
          <span>g</span>
        </label>
      </div>
      <div className="review-item__side">
        <span>{formatCalories(item.nutrients.calories)} kcal</span>
        <button type="button" onClick={onRemove} aria-label={`Remove ${item.name}`}>
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
      {item.aiNutrients.calories >= SLIDER_MIN_KCAL ? (
        <div className="review-item__slider">
          <input
            type="range"
            min={1}
            max={sliderMax}
            step={sliderStep}
            value={Math.min(item.grams, sliderMax)}
            onChange={(event) => onChange(withGrams(item, Number(event.target.value)))}
            aria-label={`Portion of ${item.name} in grams`}
            style={{ "--ai-mark": `${(item.aiGrams / sliderMax) * 100}%` } as CSSProperties}
          />
          <button
            type="button"
            className={item.grams === item.aiGrams ? "is-ai" : ""}
            onClick={() => onChange(withGrams(item, item.aiGrams))}
            aria-label={`Reset ${item.name} to the AI estimate`}
          >
            AI {formatNutrientValue(item.aiGrams)} g
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function CaptureMealSheet({
  open,
  date,
  initialMeal,
  onClose,
}: {
  open: boolean;
  date: string;
  initialMeal?: MealType;
  onClose: () => void;
}) {
  const { data, addEntry, notify } = useRyuk();
  const [phase, setPhase] = useState<Phase>("compose");
  const [showSetup, setShowSetup] = useState(false);
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [description, setDescription] = useState("");
  const [meal, setMeal] = useState<MealType>(initialMeal ?? mealForTime());
  const [preparing, setPreparing] = useState(false);
  const [localError, setLocalError] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [errorDetail, setErrorDetail] = useState("");
  const [estimate, setEstimate] = useState<MealEstimate | null>(null);
  const [title, setTitle] = useState("");
  const [draft, setDraft] = useState<DraftItem[]>([]);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const config = data?.settings.ai;
  const configured = config ? isAiConfigured(config) : false;
  const canEstimate = Boolean(photo || description.trim()) && configured && !preparing;
  const totals = sumNutrients(draft.map((item) => item.nutrients));

  useLayoutEffect(() => {
    if (!open) return;
    controllerRef.current?.abort();
    setPhase("compose");
    setShowSetup(false);
    setPhoto(null);
    setDescription("");
    setMeal(initialMeal ?? mealForTime());
    setPreparing(false);
    setLocalError("");
    setErrorMessage("");
    setErrorDetail("");
    setEstimate(null);
    setTitle("");
    setDraft([]);
  }, [open, initialMeal]);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  if (!data) return null;

  const chooseFile = async (file: File | undefined) => {
    if (!file) return;
    setPreparing(true);
    setLocalError("");
    try {
      const prepared = await preparePhoto(file);
      setPhoto(prepared);
      setEstimate(null);
      setPhase("compose");
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "That photo could not be prepared.");
    } finally {
      setPreparing(false);
    }
  };

  const runEstimate = async () => {
    if (!config || !canEstimate) return;
    const controller = new AbortController();
    controllerRef.current?.abort();
    controllerRef.current = controller;
    setErrorMessage("");
    setErrorDetail("");
    setPhase("loading");
    try {
      const result = await estimateMeal({
        config,
        photo: photo?.full,
        description,
        suggestedMeal: meal,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setEstimate(result);
      setTitle(result.title);
      setMeal(result.meal);
      setDraft(
        result.items.map((item) => ({
          id: newId(),
          name: item.name,
          grams: item.grams,
          nutrients: item.nutrients,
          aiGrams: item.grams,
          aiNutrients: item.nutrients,
        })),
      );
      setPhase("review");
    } catch (error) {
      if (controller.signal.aborted) return;
      setPhase("error");
      setErrorMessage(error instanceof AIError ? error.message : "The estimate failed. Try again.");
      setErrorDetail(error instanceof AIError ? error.detail ?? "" : "");
    }
  };

  const close = () => {
    controllerRef.current?.abort();
    onClose();
  };

  const backFromReview = () => {
    controllerRef.current?.abort();
    setPhase("compose");
  };

  const stop = () => {
    controllerRef.current?.abort();
    setPhase("compose");
  };

  const logMeal = () => {
    if (!draft.length) return;
    const finalTitle = title.trim() || draft.map((item) => item.name).slice(0, 3).join(", ") || "AI meal";
    addEntry({
      date,
      meal,
      title: finalTitle.slice(0, 100),
      source: "ai",
      confidence: estimate?.confidence,
      note: estimate?.note,
      photo: photo?.thumbnail,
      items: draft.map((item) => ({
        id: item.id,
        name: item.name.trim() || "Ingredient",
        grams: item.grams,
        per100: scaleNutrients(item.nutrients, 100 / item.grams),
      })),
    });
    notify(`${finalTitle} added to ${mealLabels[meal].toLowerCase()}.`);
    onClose();
  };

  const titleText = showSetup
    ? "Connect a model"
    : phase === "review"
      ? "Check the plate"
      : phase === "loading"
        ? "Estimating"
        : phase === "error"
          ? "Estimate failed"
          : "New meal";


  const footer = showSetup
    ? undefined
    : phase === "compose"
      ? (
          <div className="sheet-action">
            <button
              type="button"
              className="button button--accent"
              onClick={() => (configured ? runEstimate() : setShowSetup(true))}
              disabled={configured && !canEstimate}
            >
              {configured ? "Estimate" : "Connect a model"}
            </button>
          </div>
        )
      : phase === "review"
        ? (
            <div className="sheet-action">
              <div className="sheet-action__total">
                <strong>{formatCalories(totals.calories)} kcal</strong>
              </div>
              <button type="button" className="button button--accent" onClick={logMeal} disabled={!draft.length}>
                <Check size={17} aria-hidden="true" />
                Log meal
              </button>
            </div>
          )
        : undefined;

  return (
    <Sheet
      open={open}
      full
      title={titleText}
      eyebrow={isToday(date) ? undefined : relativeDate(date)}
      onClose={close}
      onBack={
        showSetup
          ? () => setShowSetup(false)
          : phase === "review" || phase === "error"
            ? backFromReview
            : undefined
      }
      footer={footer}
      scrollKey={`${phase}-${showSetup ? "setup" : "meal"}`}
    >
      <input
        ref={cameraRef}
        hidden
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void chooseFile(file);
        }}
      />
      <input
        ref={libraryRef}
        hidden
        type="file"
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          void chooseFile(file);
        }}
      />

      {showSetup ? (
        <div className="capture-setup">
          <AiConnectionForm onSaved={() => setShowSetup(false)} submitLabel="Save and continue" />
        </div>
      ) : null}

      {phase === "compose" && !showSetup ? (
        <div className="capture-compose">
          {photo ? (
            <div className="capture-photo capture-photo--filled">
              <img src={photo.full} alt="Meal preview" />
              <div className="capture-photo__actions">
                <button type="button" onClick={() => cameraRef.current?.click()}>
                  <Camera size={15} aria-hidden="true" />
                  Replace
                </button>
                <button type="button" onClick={() => setPhoto(null)}>
                  <X size={15} aria-hidden="true" />
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="capture-photo capture-photo--empty"
              onClick={() => cameraRef.current?.click()}
              disabled={preparing}
              data-autofocus
            >
              <span className="capture-photo__aperture">
                {preparing ? (
                  <LoaderCircle size={30} className="spin" aria-hidden="true" />
                ) : (
                  <Aperture size={32} strokeWidth={1.4} aria-hidden="true" />
                )}
              </span>
              <strong>{preparing ? "Preparing photo…" : "Take a photo"}</strong>
            </button>
          )}

          <div className="capture-photo__tools">
            <button type="button" onClick={() => libraryRef.current?.click()} disabled={preparing}>
              <ImagePlus size={16} aria-hidden="true" />
              Choose from library
            </button>
          </div>

          {localError ? (
            <p className="form-error" role="alert">
              {localError}
            </p>
          ) : null}

          <label className="field">
            <span className="field-label">Description</span>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Homemade, one tablespoon of olive oil, ate half…"
              rows={3}
              maxLength={500}
            />
          </label>

          <MealPicker value={meal} onChange={setMeal} />
        </div>
      ) : null}

      {phase === "loading" ? (
        <div className="capture-loading" aria-live="polite">
          <div className={photo ? "capture-scan capture-scan--photo" : "capture-scan capture-scan--text"}>
            {photo ? <img src={photo.full} alt="Meal being estimated" /> : <p>“{description.trim().slice(0, 180)}”</p>}
            <span className="capture-scan__line" aria-hidden="true" />
            <span className="capture-scan__corner capture-scan__corner--tl" aria-hidden="true" />
            <span className="capture-scan__corner capture-scan__corner--tr" aria-hidden="true" />
            <span className="capture-scan__corner capture-scan__corner--bl" aria-hidden="true" />
            <span className="capture-scan__corner capture-scan__corner--br" aria-hidden="true" />
          </div>
          <button type="button" className="button button--ghost button--small" onClick={stop}>
            Stop
          </button>
        </div>
      ) : null}

      {phase === "error" ? (
        <div className="capture-error" role="alert">
          <span className="capture-error__icon">
            <AlertTriangle size={24} strokeWidth={1.6} aria-hidden="true" />
          </span>
          <p>{errorMessage}</p>
          {errorDetail ? (
            <details className="capture-error__detail">
              <summary>Technical detail</summary>
              <pre>{errorDetail}</pre>
            </details>
          ) : null}
          <div className="capture-error__actions">
            <button type="button" className="button button--ink" onClick={runEstimate}>
              <RefreshCw size={16} aria-hidden="true" />
              Try again
            </button>
            <button type="button" className="button button--ghost" onClick={backFromReview}>
              Adjust the meal
            </button>
          </div>
        </div>
      ) : null}

      {phase === "review" ? (
        <div className="capture-review">
          <p className="sr-only" role="status">
            Estimate ready. {draft.length} ingredients, {formatCalories(totals.calories)} kilocalories.
          </p>
          <div className="capture-review__head">
            {photo ? (
              <img src={photo.thumbnail} alt="" />
            ) : null}
            <div>
              {estimate?.confidence === "low" ? <p className="confidence">Low confidence</p> : null}
              <label className="review-title">
                <span className="sr-only">Meal name</span>
                <textarea
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  rows={2}
                  maxLength={100}
                />
              </label>
            </div>
          </div>

          {estimate?.note ? <p className="estimate-note">{estimate.note}</p> : null}

          <div className="review-items">
            {draft.map((item, index) => (
              <DraftRow
                key={item.id}
                item={item}
                index={index}
                onChange={(patch) =>
                  setDraft((items) => items.map((entry) => (entry.id === item.id ? { ...entry, ...patch } : entry)))
                }
                onRemove={() => setDraft((items) => items.filter((entry) => entry.id !== item.id))}
              />
            ))}
          </div>

          {draft.length === 0 ? (
            <p className="review-empty">No ingredients left. Go back to estimate again.</p>
          ) : (
            <>
              <div className="macro-line">
                <span>
                  <strong>{formatNutrientValue(totals.protein)} g</strong> protein
                </span>
                <span>
                  <strong>{formatNutrientValue(totals.carbs)} g</strong> carbs
                </span>
                <span>
                  <strong>{formatNutrientValue(totals.fat)} g</strong> fat
                </span>
              </div>

              <MealPicker value={meal} onChange={setMeal} />
            </>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}
