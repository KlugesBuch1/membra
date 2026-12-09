import { clamp, emptyNutrients, mealForTime } from "./nutrition";
import type { AIConfig, Confidence, MealEstimate, MealEstimateItem, MealType, NutrientKey, Nutrients } from "./types";

type ImagePart = {
  type: "image_url";
  image_url: { url: string };
};

type TextPart = {
  type: "text";
  text: string;
};

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | (TextPart | ImagePart)[];
};

export class AIError extends Error {
  detail?: string;

  constructor(message: string, detail?: string) {
    super(message);
    this.name = "AIError";
    this.detail = detail;
  }
}

export function isAiConfigured(config: AIConfig): boolean {
  return Boolean(config.baseUrl.trim() && config.model.trim());
}

function contentOf(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return "";
  const message = (choices[0] as { message?: unknown }).message;
  if (!message || typeof message !== "object") {
    const text = (choices[0] as { text?: unknown }).text;
    return typeof text === "string" ? text : "";
  }
  const content = (message as { content?: unknown }).content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string") {
          return (part as { text: string }).text;
        }
        return "";
      })
      .join("");
  }
  return "";
}

export async function chatComplete(
  config: AIConfig,
  messages: ChatMessage[],
  signal?: AbortSignal,
): Promise<string> {
  let response: Response;
  try {
    response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: config.model,
        reasoning: config.reasoning,
        messages,
      }),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new AIError("The estimate was stopped.");
    }
    throw new AIError("Could not reach the model. Is the Membra server running?");
  }

  let payload: unknown;
  const raw = await response.text();
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    throw new AIError("The server returned an unreadable response.", raw.slice(0, 500));
  }

  const key = config.apiKey.trim();
  const redact = (value: string) => (key ? value.split(key).join("[hidden]") : value);

  if (!response.ok) {
    const error = payload && typeof payload === "object" ? (payload as { error?: unknown }).error : undefined;
    const message =
      typeof error === "string"
        ? error
        : error && typeof error === "object" && typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string }).message
          : `The model request failed with HTTP ${response.status}.`;
    throw new AIError(redact(message), redact(raw.slice(0, 800)));
  }

  const content = contentOf(payload);
  if (!content.trim()) {
    if (thinkingOnly(payload)) {
      throw new AIError(
        "The model spent its whole answer on reasoning. Turn on Reasoning under AI model, or pick a non-reasoning model.",
      );
    }
    throw new AIError("The model returned an empty answer.");
  }
  return content;
}

function thinkingOnly(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== "object") return false;
  const choice = choices[0] as { finish_reason?: unknown; message?: unknown };
  if (choice.finish_reason !== "length" || !choice.message || typeof choice.message !== "object") return false;
  const reasoning = (choice.message as { reasoning_content?: unknown }).reasoning_content;
  return typeof reasoning === "string" && reasoning.trim().length > 0;
}

export function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^\uFEFF/, "");
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new AIError("The model did not return a meal in the expected shape.", raw.slice(0, 800));
  }
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    throw new AIError("The model's meal data could not be read.", raw.slice(0, 800));
  }
}

function numeric(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function nutrientObject(raw: Record<string, unknown>): Nutrients {
  const nutrients = emptyNutrients();
  for (const key of Object.keys(nutrients) as NutrientKey[]) {
    nutrients[key] = clamp(numeric(raw[key]), 0, 20000);
  }
  if (nutrients.calories === 0 && (nutrients.protein || nutrients.carbs || nutrients.fat)) {
    nutrients.calories = nutrients.protein * 4 + nutrients.carbs * 4 + nutrients.fat * 9;
  }
  return nutrients;
}

export function parseMealEstimate(raw: string, suggestedMeal?: MealType): MealEstimate {
  const parsed = extractJson(raw);
  if (!parsed || typeof parsed !== "object") {
    throw new AIError("The model's answer was not an object.");
  }
  const record = parsed as Record<string, unknown>;
  const itemsRaw = Array.isArray(record.items) ? record.items : [];
  const items: MealEstimateItem[] = [];

  for (const value of itemsRaw.slice(0, 14)) {
    if (!value || typeof value !== "object") continue;
    const item = value as Record<string, unknown>;
    const name = stringValue(item.name).slice(0, 120);
    const grams = clamp(numeric(item.grams, 100), 1, 5000);
    if (!name) continue;
    const nutrients = nutrientObject(item);
    const hasEnergy = nutrients.calories > 0 || nutrients.protein > 0 || nutrients.carbs > 0 || nutrients.fat > 0;
    if (!hasEnergy) continue;
    items.push({ name, grams, nutrients });
  }

  if (items.length === 0) {
    throw new AIError("The model could not find food in that photo or description. Try a clearer photo or a few more words.");
  }

  const meal =
    record.meal === "breakfast" || record.meal === "lunch" || record.meal === "dinner" || record.meal === "snack"
      ? record.meal
      : suggestedMeal ?? mealForTime();
  const confidence =
    record.confidence === "low" || record.confidence === "high" || record.confidence === "medium"
      ? (record.confidence as Confidence)
      : "medium";
  const title =
    stringValue(record.title).slice(0, 100) ||
    items.map((item) => item.name).slice(0, 3).join(", ").slice(0, 100) ||
    "AI meal";
  const note = stringValue(record.note).slice(0, 400);

  return { title, meal, confidence, items, note: note || undefined };
}

function mealMessages({
  image,
  description,
  suggestedMeal,
}: {
  image?: string;
  description: string;
  suggestedMeal: MealType;
}): ChatMessage[] {
  const instructions = `You are the nutrition estimator inside Membra, a personal food diary. Read the meal photo and/or the description and break the meal into edible ingredients. Return only one JSON object and nothing else.

The JSON shape must be exactly:
{
  "title": "short name for the meal",
  "meal": "breakfast" | "lunch" | "dinner" | "snack",
  "confidence": "low" | "medium" | "high",
  "note": "one short sentence about what is uncertain",
  "items": [
    {
      "name": "ingredient name",
      "grams": 0,
      "calories": 0,
      "protein": 0,
      "carbs": 0,
      "fat": 0,
      "fiber": 0,
      "sugar": 0,
      "sodium": 0,
      "potassium": 0,
      "calcium": 0,
      "iron": 0,
      "vitaminC": 0,
      "vitaminD": 0
    }
  ]
}

Rules:
- Nutrition values are totals for the stated portion, not per 100 grams.
- Use grams as the edible cooked or served weight.
- Calories should roughly match 4*protein + 4*carbs + 9*fat.
- Sodium, potassium, calcium, iron, vitamin C and vitamin D are in milligrams; vitamin D is in micrograms.
- Estimate micronutrients only when you have a reasonable basis. Use 0 when you do not.
- Split mixed dishes and plates into 2 to 8 visible components.
- Do not invent a brand. Do not add ingredients you cannot see or infer from the description.
- If the image is unclear, lower the confidence and explain why in the note.
- The suggested meal period is ${suggestedMeal}, but use the one that fits the food and time.
- Keep the title under 60 characters and the note under 180 characters.
- Return valid JSON only: no markdown, no code fences, no prose.`;

  const userText = description.trim()
    ? `Describe this meal: ${description.trim()}`
    : "No description was provided. Estimate only what can reasonably be seen.";

  const content: (TextPart | ImagePart)[] = [{ type: "text", text: userText }];
  if (image) {
    content.push({ type: "image_url", image_url: { url: image } });
  }

  return [
    { role: "system", content: instructions },
    { role: "user", content },
  ];
}

export async function estimateMeal({
  config,
  photo,
  description,
  suggestedMeal,
  signal,
}: {
  config: AIConfig;
  photo?: string;
  description: string;
  suggestedMeal: MealType;
  signal?: AbortSignal;
}): Promise<MealEstimate> {
  if (!isAiConfigured(config)) {
    throw new AIError("Connect an AI model first.");
  }
  if (!photo && !description.trim()) {
    throw new AIError("Add a photo or describe the meal first.");
  }
  const answer = await chatComplete(
    config,
    mealMessages({ image: photo, description, suggestedMeal }),
    signal,
  );
  return parseMealEstimate(answer, suggestedMeal);
}

export async function testModel(config: AIConfig): Promise<string> {
  if (!isAiConfigured(config)) {
    throw new AIError("Add a base URL and model name first.");
  }
  const ask = (reasoning: boolean) =>
    chatComplete({ ...config, reasoning }, [
      {
        role: "user",
        content: "Reply with the single word OK. Do not add anything else.",
      },
    ]);

  try {
    return (await ask(config.reasoning)).trim().slice(0, 120);
  } catch (error) {
    if (!config.reasoning || !(error instanceof AIError)) throw error;
    const fallback = await ask(false);
    return `${fallback.trim().slice(0, 100)} (this model does not need Reasoning on)`;
  }
}
