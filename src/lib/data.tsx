import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { AppData, LogEntry, LogItem, Settings, WeightEntry } from "./types";
import { newId } from "./id";
import { createEmptyData, clearStoredData, loadAppData, normalizeAppData, saveAppData } from "./storage";

type NewEntry = {
  date: string;
  meal: LogEntry["meal"];
  title: string;
  items: LogItem[];
  source: LogEntry["source"];
  photo?: string;
  note?: string;
  confidence?: LogEntry["confidence"];
  createdAt?: string;
};

type RyukValue = {
  data: AppData | null;
  status: "loading" | "ready";
  saveError: boolean;
  addEntry: (entry: NewEntry) => LogEntry;
  updateEntry: (id: string, entry: Partial<LogEntry>) => void;
  removeEntry: (id: string) => void;
  upsertWeight: (weight: Omit<WeightEntry, "id" | "createdAt">) => void;
  removeWeight: (id: string) => void;
  toggleTrainingDay: (date: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  addRecentFood: (foodId: string) => void;
  importData: (value: unknown) => void;
  clearAll: () => Promise<void>;
  notify: (message: string) => void;
  toast: string | null;
  dismissToast: () => void;
};

const RyukContext = createContext<RyukValue | null>(null);

export function RyukProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const loaded = useRef(false);
  const latestData = useRef<AppData | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    loadAppData()
      .then((stored) => {
        if (!active) return;
        setData(stored ?? createEmptyData());
        loaded.current = true;
      })
      .catch(() => {
        if (!active) return;
        setData(createEmptyData());
        loaded.current = true;
      });
    return () => {
      active = false;
    };
  }, []);

  useLayoutEffect(() => {
    latestData.current = data;
    if (!data || !loaded.current) return;
    saveAppData(data)
      .then(() => setSaveError(false))
      .catch(() => setSaveError(true));
  }, [data]);

  useEffect(() => {
    const flush = () => {
      if (latestData.current && loaded.current) {
        saveAppData(latestData.current).catch(() => setSaveError(true));
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibility);
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const notify = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const addEntry = useCallback((entry: NewEntry) => {
    const next: LogEntry = {
      ...entry,
      id: newId(),
      createdAt: entry.createdAt ?? new Date().toISOString(),
    };
    setData((current) => {
      if (!current) return current;
      return { ...current, entries: [...current.entries, next] };
    });
    return next;
  }, []);

  const updateEntry = useCallback((id: string, patch: Partial<LogEntry>) => {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        entries: current.entries.map((entry) => (entry.id === id ? { ...entry, ...patch, id: entry.id } : entry)),
      };
    });
  }, []);

  const removeEntry = useCallback((id: string) => {
    setData((current) => {
      if (!current) return current;
      return { ...current, entries: current.entries.filter((entry) => entry.id !== id) };
    });
  }, []);

  const upsertWeight = useCallback((weight: Omit<WeightEntry, "id" | "createdAt">) => {
    setData((current) => {
      if (!current) return current;
      const existing = current.weights.find((item) => item.date === weight.date);
      const nextWeight: WeightEntry = {
        id: existing?.id ?? newId(),
        date: weight.date,
        weightKg: weight.weightKg,
        createdAt: new Date().toISOString(),
      };
      return {
        ...current,
        weights: [...current.weights.filter((item) => item.date !== weight.date), nextWeight].sort((a, b) =>
          a.date.localeCompare(b.date),
        ),
      };
    });
  }, []);

  const removeWeight = useCallback((id: string) => {
    setData((current) => {
      if (!current) return current;
      return { ...current, weights: current.weights.filter((weight) => weight.id !== id) };
    });
  }, []);

  const toggleTrainingDay = useCallback((date: string) => {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        trainingDays: current.trainingDays.includes(date)
          ? current.trainingDays.filter((day) => day !== date)
          : [...current.trainingDays, date],
      };
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        settings: {
          ...current.settings,
          ...patch,
          targets: { ...current.settings.targets, ...(patch.targets ?? {}) },
          goal: { ...current.settings.goal, ...(patch.goal ?? {}) },
          ai: { ...current.settings.ai, ...(patch.ai ?? {}) },
        },
      };
    });
  }, []);

  const addRecentFood = useCallback((foodId: string) => {
    setData((current) => {
      if (!current) return current;
      return {
        ...current,
        recentFoodIds: [foodId, ...current.recentFoodIds.filter((id) => id !== foodId)].slice(0, 12),
      };
    });
  }, []);

  const importData = useCallback((value: unknown) => {
    const normalized = normalizeAppData(value);
    setData(normalized);
    loaded.current = true;
    notify(`Imported ${normalized.entries.length} meals.`);
  }, [notify]);

  const clearAll = useCallback(async () => {
    await clearStoredData();
    setData(createEmptyData());
    loaded.current = true;
    notify("Everything on this device was cleared.");
  }, [notify]);

  const value: RyukValue = {
    data,
    status: data ? "ready" : "loading",
    saveError,
    addEntry,
    updateEntry,
    removeEntry,
    upsertWeight,
    removeWeight,
    toggleTrainingDay,
    updateSettings,
    addRecentFood,
    importData,
    clearAll,
    notify,
    toast,
    dismissToast,
  };

  return <RyukContext.Provider value={value}>{children}</RyukContext.Provider>;
}

export function useRyuk(): RyukValue {
  const context = useContext(RyukContext);
  if (!context) {
    throw new Error("useRyuk must be used inside RyukProvider");
  }
  return context;
}
