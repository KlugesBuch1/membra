import { newId } from "./id";
import { defaultSettings, emptyNutrients, microDefinitions } from "./nutrition";
import type { AppData, LogEntry, LogItem, Nutrients, WeightEntry } from "./types";

// Storage names keep the old app name: changing them would hide existing diaries.
const DB_NAME = "membra";
const DB_VERSION = 1;
const STORE_NAME = "app";
const STATE_KEY = "state";
const FALLBACK_KEY = "membra:state";

let dbPromise: Promise<IDBDatabase> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function finite(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function isoTimestamp(value: unknown): string {
  const raw = text(value);
  const parsed = raw ? Date.parse(raw) : Number.NaN;
  return Number.isNaN(parsed) ? new Date().toISOString() : new Date(parsed).toISOString();
}

function sanitizeNutrients(value: unknown): Nutrients {
  const nutrients = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const result = emptyNutrients();
  for (const key of Object.keys(result) as (keyof Nutrients)[]) {
    result[key] = Math.max(0, finite(nutrients[key]));
  }
  return result;
}

function sanitizeItem(value: unknown): LogItem | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const name = text(item.name).trim();
  if (!name) return null;
  return {
    id: text(item.id) || newId(),
    name,
    grams: Math.max(1, finite(item.grams, 100)),
    per100: sanitizeNutrients(item.per100),
  };
}

function sanitizeEntry(value: unknown): LogEntry | null {
  if (!value || typeof value !== "object") return null;
  const entry = value as Record<string, unknown>;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text(entry.date))) return null;
  const items = Array.isArray(entry.items)
    ? entry.items.map(sanitizeItem).filter((item): item is LogItem => item !== null)
    : [];
  if (items.length === 0) return null;
  const meal =
    entry.meal === "breakfast" || entry.meal === "lunch" || entry.meal === "dinner" || entry.meal === "snack"
      ? entry.meal
      : "snack";
  const source = entry.source === "ai" || entry.source === "search" ? entry.source : "quick";
  const confidence =
    entry.confidence === "low" || entry.confidence === "high" ? entry.confidence : entry.confidence === "medium" ? "medium" : undefined;
  const photo = text(entry.photo);
  return {
    id: text(entry.id) || newId(),
    date: text(entry.date),
    createdAt: isoTimestamp(entry.createdAt),
    meal,
    title: text(entry.title).trim() || items[0].name,
    items,
    source,
    photo: photo.startsWith("data:image/") ? photo : undefined,
    note: text(entry.note).trim() || undefined,
    confidence,
  };
}

function sanitizeWeight(value: unknown): WeightEntry | null {
  if (!value || typeof value !== "object") return null;
  const weight = value as Record<string, unknown>;
  const weightKg = finite(weight.weightKg);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text(weight.date)) || weightKg <= 0) return null;
  return {
    id: text(weight.id) || newId(),
    date: text(weight.date),
    weightKg,
    createdAt: isoTimestamp(weight.createdAt),
  };
}

export function createEmptyData(): AppData {
  return {
    version: 1,
    entries: [],
    weights: [],
    recentFoodIds: [],
    trainingDays: [],
    settings: defaultSettings(),
  };
}

export function normalizeAppData(value: unknown): AppData {
  if (!value || typeof value !== "object") {
    throw new Error("That file is not a Ryuk backup.");
  }
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.entries) || !Array.isArray(raw.weights)) {
    throw new Error("That file is missing the diary data.");
  }
  const base = createEmptyData();
  const rawSettings = raw.settings && typeof raw.settings === "object" ? (raw.settings as Record<string, unknown>) : {};
  const settings = base.settings;
  if (rawSettings.targets && typeof rawSettings.targets === "object") {
    settings.targets = sanitizeNutrients(rawSettings.targets);
    for (const key of Object.keys(settings.targets) as (keyof Nutrients)[]) {
      if (settings.targets[key] <= 0) settings.targets[key] = base.settings.targets[key];
    }
  }
  if (rawSettings.goal && typeof rawSettings.goal === "object") {
    const goal = rawSettings.goal as Record<string, unknown>;
    settings.goal = {
      kind: goal.kind === "lose" || goal.kind === "gain" ? goal.kind : "maintain",
      rateKgPerWeek: Math.max(0, finite(goal.rateKgPerWeek, base.settings.goal.rateKgPerWeek)),
      weightKg: Math.max(20, finite(goal.weightKg, base.settings.goal.weightKg)),
      heightCm: Math.max(80, finite(goal.heightCm, base.settings.goal.heightCm)),
      age: Math.max(13, finite(goal.age, base.settings.goal.age)),
      sex: goal.sex === "female" || goal.sex === "male" ? goal.sex : "unspecified",
    };
  }
  if (rawSettings.ai && typeof rawSettings.ai === "object") {
    const ai = rawSettings.ai as Record<string, unknown>;
    settings.ai = {
      baseUrl: text(ai.baseUrl, base.settings.ai.baseUrl),
      model: text(ai.model),
      reasoning: ai.reasoning !== false,
    };
  }
  const checkFrom = text(rawSettings.checkFrom);
  settings.checkFrom = /^\d{4}-\d{2}-\d{2}$/.test(checkFrom) ? checkFrom : "";
  settings.units = rawSettings.units === "imperial" ? "imperial" : "metric";
  const { homeNutrients } = rawSettings;
  if (Array.isArray(homeNutrients)) {
    settings.homeNutrients = microDefinitions.map(({ key }) => key).filter((key) => homeNutrients.includes(key));
  }
  const entries = raw.entries.map(sanitizeEntry).filter((entry): entry is LogEntry => entry !== null);
  const weights = raw.weights.map(sanitizeWeight).filter((weight): weight is WeightEntry => weight !== null);
  const recentFoodIds = Array.isArray(raw.recentFoodIds)
    ? raw.recentFoodIds.filter((id): id is string => typeof id === "string").slice(0, 20)
    : [];
  const trainingDays = Array.isArray(raw.trainingDays)
    ? raw.trainingDays.filter((day): day is string => /^\d{4}-\d{2}-\d{2}$/.test(text(day)))
    : [];
  return {
    version: 1,
    entries,
    weights,
    recentFoodIds,
    trainingDays,
    settings,
  };
}

type Snapshot = {
  savedAt: number;
  data: AppData;
};

function parseSnapshot(value: unknown): Snapshot | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.data && typeof record.data === "object" && typeof record.savedAt === "number") {
    return { savedAt: record.savedAt, data: normalizeAppData(record.data) };
  }
  return { savedAt: 0, data: normalizeAppData(value) };
}

function readLocalSnapshot(): Snapshot | null {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? parseSnapshot(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeLocalSnapshot(snapshot: Snapshot): void {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(snapshot));
  } catch {
    const withoutPhotos = {
      ...snapshot.data,
      entries: snapshot.data.entries.map((entry) => ({ ...entry, photo: undefined })),
    };
    localStorage.setItem(FALLBACK_KEY, JSON.stringify({ savedAt: snapshot.savedAt, data: withoutPhotos }));
  }
}

async function readIndexedSnapshot(): Promise<Snapshot | null> {
  if (!hasIndexedDb()) return null;
  try {
    const db = await openDb();
    const transaction = db.transaction(STORE_NAME, "readonly");
    const value = await requestToPromise(transaction.objectStore(STORE_NAME).get(STATE_KEY));
    return value ? parseSnapshot(value) : null;
  } catch {
    dbPromise = null;
    return null;
  }
}

async function writeIndexedSnapshot(snapshot: Snapshot): Promise<void> {
  if (!hasIndexedDb()) throw new Error("IndexedDB is unavailable");
  try {
    const db = await openDb();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(snapshot, STATE_KEY);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch (error) {
    dbPromise = null;
    throw error;
  }
}

export async function loadAppData(): Promise<AppData | null> {
  const [indexed, local] = await Promise.all([readIndexedSnapshot(), Promise.resolve(readLocalSnapshot())]);
  if (indexed && local) {
    return local.savedAt > indexed.savedAt ? local.data : indexed.data;
  }
  return indexed?.data ?? local?.data ?? null;
}

export async function saveAppData(data: AppData): Promise<void> {
  const snapshot = { savedAt: Date.now(), data };
  let localSaved = false;
  let indexedSaved = false;
  try {
    writeLocalSnapshot(snapshot);
    localSaved = true;
  } catch {
    localSaved = false;
  }
  try {
    await writeIndexedSnapshot(snapshot);
    indexedSaved = true;
  } catch {
    indexedSaved = false;
  }
  if (!localSaved && !indexedSaved) {
    throw new Error("Neither local storage method accepted the diary.");
  }
}

export async function clearStoredData(): Promise<void> {
  try {
    if (!hasIndexedDb()) throw new Error("IndexedDB is unavailable");
    const db = await openDb();
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(STATE_KEY);
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    dbPromise = null;
  }
  try {
    localStorage.removeItem(FALLBACK_KEY);
  } catch {
    return;
  }
}
