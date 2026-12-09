import { useEffect, useState } from "react";
import {
  Aperture,
  ArrowRight,
  BookOpen,
  ChartNoAxesColumnIncreasing,
  CircleUserRound,
  House,
  Plus,
  X,
} from "lucide-react";
import { useMembra } from "./lib/data";
import { todayKey } from "./lib/date";
import { mealForTime } from "./lib/nutrition";
import type { LogEntry, MealType } from "./lib/types";
import { AddMealSheet } from "./flows/AddMealSheet";
import { CaptureMealSheet } from "./flows/CaptureMealSheet";
import { EntrySheet } from "./flows/EntrySheet";
import { MicroSheet } from "./flows/MicroSheet";
import { Today } from "./screens/Today";
import { Diary } from "./screens/Diary";

type Tab = "today" | "diary" | "trends" | "you";

type AddRequest = {
  date: string;
  meal?: MealType;
  mode?: "menu" | "search" | "portion" | "quick";
};

const tabs = [
  { id: "today", label: "Today", icon: House },
  { id: "diary", label: "Diary", icon: BookOpen },
  { id: "trends", label: "Trends", icon: ChartNoAxesColumnIncreasing },
  { id: "you", label: "You", icon: CircleUserRound },
] as const;

function Wordmark() {
  return (
    <span className="wordmark">
      <span className="wordmark__seed" aria-hidden="true" />
      membra
    </span>
  );
}

function ShellNav({
  tab,
  onChange,
  onAdd,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  onAdd: () => void;
}) {
  return (
    <nav className="rail-nav" aria-label="Main navigation">
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "rail-nav__item is-active" : "rail-nav__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" className="rail-nav__capture" onClick={onAdd}>
        <Aperture size={18} strokeWidth={1.8} aria-hidden="true" />
        <span>Add a meal</span>
      </button>
    </nav>
  );
}

function TabBar({
  tab,
  onChange,
  onAdd,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
  onAdd: () => void;
}) {
  return (
    <nav className="tabbar" aria-label="Main navigation">
      {tabs.slice(0, 2).map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "tabbar__item is-active" : "tabbar__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" className="tabbar__capture" aria-label="Add a meal" onClick={onAdd}>
        <Plus size={25} strokeWidth={2} aria-hidden="true" />
      </button>
      {tabs.slice(2).map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "tabbar__item is-active" : "tabbar__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

function Toast() {
  const { toast, dismissToast } = useMembra();
  if (!toast) return null;
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{toast}</span>
      <button type="button" onClick={dismissToast} aria-label="Dismiss message">
        <X size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

function Opening() {
  return (
    <div className="opening">
      <div className="opening__brand">
        <Wordmark />
        <span className="eyebrow">Opening your diary</span>
      </div>
      <div className="opening__lines" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function TrendsPlaceholder() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">The longer view</span>
          <h1>Trends</h1>
        </div>
      </header>
      <div className="placeholder-panel">
        <ChartNoAxesColumnIncreasing size={28} strokeWidth={1.5} aria-hidden="true" />
        <h2>Evidence builds slowly</h2>
        <p>Log a few days and this page will show the shape of your week.</p>
      </div>
    </div>
  );
}

function YouPlaceholder() {
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <span className="eyebrow">Settings</span>
          <h1>You</h1>
        </div>
      </header>
      <div className="placeholder-panel">
        <CircleUserRound size={28} strokeWidth={1.5} aria-hidden="true" />
        <h2>Your targets, model and data</h2>
        <p>Set your goal, connect a model and take a backup.</p>
        <button type="button" className="text-button">
          Open settings
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const { data, status, saveError } = useMembra();
  const [tab, setTab] = useState<Tab>("today");
  const [addRequest, setAddRequest] = useState<AddRequest | null>(null);
  const [captureRequest, setCaptureRequest] = useState<AddRequest | null>(null);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [microsOpen, setMicrosOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${tabs.find((item) => item.id === tab)?.label ?? "Today"} · Membra`;
  }, [tab]);

  if (status === "loading" || !data) return <Opening />;

  const openAdd = (request: AddRequest = { date: todayKey() }) => setAddRequest(request);
  const openCapture = (request: AddRequest = { date: todayKey(), meal: mealForTime() }) => {
    setAddRequest(null);
    setCaptureRequest(request);
  };
  const selectedEntry: LogEntry | null = entryId ? data.entries.find((entry) => entry.id === entryId) ?? null : null;

  const openEntry = (entry: LogEntry) => {
    setEntryId(entry.id);
  };

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail__brand">
          <Wordmark />
          <p>Food, measured.</p>
        </div>
        <ShellNav
          tab={tab}
          onChange={setTab}
          onAdd={() => openAdd({ date: todayKey(), meal: mealForTime() })}
        />
        <div className="rail__foot">
          <span className="rail__status" aria-hidden="true" />
          Local to this device
        </div>
      </aside>

      <div className="app-column">
        <header className="mobile-head">
          <Wordmark />
          <span className="mobile-head__date">
            {new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date())}
          </span>
        </header>

        <main>
          {saveError ? (
            <div className="save-warning" role="alert">
              Changes are not saving. Export a backup from You before closing the app.
            </div>
          ) : null}
          {tab === "today" ? (
            <Today
              onAdd={(meal) => openAdd({ date: todayKey(), meal })}
              onSearch={() => openAdd({ date: todayKey(), mode: "search" })}
              onCapture={() => openCapture({ date: todayKey(), meal: mealForTime() })}
              onOpenEntry={openEntry}
              onOpenDiary={() => setTab("diary")}
              onOpenMicros={() => setMicrosOpen(true)}
            />
          ) : null}
          {tab === "diary" ? (
            <Diary
              onAdd={(date, meal) => openAdd({ date, meal })}
              onOpenEntry={openEntry}
            />
          ) : null}
          {tab === "trends" ? <TrendsPlaceholder /> : null}
          {tab === "you" ? <YouPlaceholder /> : null}
        </main>

        <TabBar
          tab={tab}
          onAdd={() => openAdd({ date: todayKey(), meal: mealForTime() })}
          onChange={(next) => {
            if (next === tab) {
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
            setTab(next);
          }}
        />
      </div>

      <AddMealSheet
        open={Boolean(addRequest)}
        date={addRequest?.date ?? todayKey()}
        initialMeal={addRequest?.meal}
        initialMode={addRequest?.mode}
        onClose={() => setAddRequest(null)}
        onOpenCapture={() =>
          openCapture({
            date: addRequest?.date ?? todayKey(),
            meal: addRequest?.meal ?? mealForTime(),
          })
        }
      />

      <CaptureMealSheet
        open={Boolean(captureRequest)}
        date={captureRequest?.date ?? todayKey()}
        initialMeal={captureRequest?.meal}
        onClose={() => setCaptureRequest(null)}
      />

      <EntrySheet entry={selectedEntry} open={Boolean(selectedEntry)} onClose={() => setEntryId(null)} />

      <MicroSheet open={microsOpen} date={todayKey()} onClose={() => setMicrosOpen(false)} />

      <Toast />
    </div>
  );
}
