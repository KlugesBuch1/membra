import { useEffect, useState } from "react";
import { ChartNoAxesColumnIncreasing, CircleUserRound, NotebookText, Plus, X } from "lucide-react";
import { useRyuk } from "./lib/data";
import { todayKey } from "./lib/date";
import { mealForTime } from "./lib/nutrition";
import { applyLook, readDesign, readTheme, type Design, type Theme } from "./lib/theme";
import type { LogEntry, MealType } from "./lib/types";
import { AddMealSheet } from "./flows/AddMealSheet";
import { CaptureMealSheet } from "./flows/CaptureMealSheet";
import { EntrySheet } from "./flows/EntrySheet";
import { MicroSheet } from "./flows/MicroSheet";
import { WeightSheet } from "./flows/WeightSheet";
import { Journal } from "./screens/Journal";
import { Login } from "./screens/Login";
import { Trends } from "./screens/Trends";
import { You } from "./screens/You";
import { useInstallPrompt } from "./lib/useInstallPrompt";

type Tab = "journal" | "progress" | "you";

type AddRequest = {
  date: string;
  meal?: MealType;
  mode?: "menu" | "search" | "portion" | "quick";
};

const tabs = [
  { id: "journal", label: "Journal", icon: NotebookText },
  { id: "progress", label: "Progress", icon: ChartNoAxesColumnIncreasing },
  { id: "you", label: "You", icon: CircleUserRound },
] as const;

function Wordmark() {
  return (
    <span className="wordmark">
      <span className="wordmark__seed" aria-hidden="true" />
      ryuk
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
        <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
        <span>Log a meal</span>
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
      {tabs.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          className={tab === id ? "tabbar__item is-active" : "tabbar__item"}
          aria-current={tab === id ? "page" : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={21} strokeWidth={tab === id ? 2.2 : 1.8} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
      <button type="button" className="tabbar__capture" onClick={onAdd}>
        <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
        <span>Log</span>
      </button>
    </nav>
  );
}

function Toast() {
  const { toast, dismissToast } = useRyuk();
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
    <div className="opening" role="status" aria-live="polite">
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

export default function App() {
  const { data, status, saveError } = useRyuk();
  const install = useInstallPrompt();
  const [tab, setTab] = useState<Tab>("journal");
  const [theme, setTheme] = useState<Theme>(() => readTheme());
  const [design, setDesign] = useState<Design>(() => readDesign());
  const [addRequest, setAddRequest] = useState<AddRequest | null>(null);
  const [captureRequest, setCaptureRequest] = useState<AddRequest | null>(null);
  const [entryId, setEntryId] = useState<string | null>(null);
  const [microsOpen, setMicrosOpen] = useState(false);
  const [journalDate, setJournalDate] = useState(() => todayKey());
  const [weightOpen, setWeightOpen] = useState(false);
  const [loggedOut, setLoggedOut] = useState(false);

  useEffect(() => {
    // Only a clear "no" locks the app, so the diary still opens offline.
    fetch("/api/login")
      .then((response) => setLoggedOut(response.status === 401))
      .catch(() => {});
  }, []);

  useEffect(() => {
    applyLook(theme, design);
  }, [theme, design]);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${tabs.find((item) => item.id === tab)?.label ?? "Journal"} · Ryuk`;
  }, [tab]);

  if (loggedOut) return <Login onLogin={() => setLoggedOut(false)} />;
  if (status === "loading" || !data) return <Opening />;

  const openAdd = (request: AddRequest = { date: todayKey() }) => setAddRequest(request);
  const openCapture = (request: AddRequest = { date: todayKey(), meal: mealForTime() }) => {
    setAddRequest(null);
    setCaptureRequest(request);
  };
  const selectedEntry: LogEntry | null = entryId ? data.entries.find((entry) => entry.id === entryId) ?? null : null;

  const logRequest: AddRequest =
    tab === "journal" && journalDate !== todayKey()
      ? { date: journalDate }
      : { date: todayKey(), meal: mealForTime() };

  const openEntry = (entry: LogEntry) => {
    setEntryId(entry.id);
  };

  return (
    <div className="app-shell">
      <aside className="rail">
        <div className="rail__brand">
          <Wordmark />
        </div>
        <ShellNav
          tab={tab}
          onChange={setTab}
          onAdd={() => openAdd(logRequest)}
        />
        <div className="rail__foot">
          <span>Stored only on this device</span>
        </div>
      </aside>

      <div className="app-column">
        <main>
          {saveError ? (
            <div className="save-warning" role="alert">
              Changes are not saving. Export a backup from You before closing the app.
            </div>
          ) : null}
          {tab === "journal" ? (
            <Journal
              date={journalDate}
              onDateChange={setJournalDate}
              onAdd={(date, meal) => openAdd({ date, meal })}
              onOpenEntry={openEntry}
              onOpenMicros={() => setMicrosOpen(true)}
            />
          ) : null}
          {tab === "progress" ? <Trends onOpenWeight={() => setWeightOpen(true)} /> : null}
          {tab === "you" ? (
            <You
              install={install}
              theme={theme}
              onThemeChange={setTheme}
              design={design}
              onDesignChange={setDesign}
            />
          ) : null}
        </main>

        <TabBar
          tab={tab}
          onAdd={() => openAdd(logRequest)}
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

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} />

      <MicroSheet open={microsOpen} date={journalDate} onClose={() => setMicrosOpen(false)} />

      <Toast />
    </div>
  );
}
