import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Database,
  Download,
  KeyRound,
  MonitorDown,
  Moon,
  Palette,
  Ruler,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { AiConnectionForm } from "../components/AiConnectionForm";
import { ConfirmSheet } from "../components/ConfirmSheet";
import { Sheet } from "../components/Sheet";
import { useRyuk } from "../lib/data";
import { downloadBackup, parseBackup } from "../lib/backup";
import { formatDateLong } from "../lib/date";
import { formatCalories, formatNutrientValue } from "../lib/nutrition";
import { formatWeight, toDisplayRate, trimNumber, weightUnit } from "../lib/units";
import { useInstallPrompt } from "../lib/useInstallPrompt";
import { GoalSheet } from "../flows/GoalSheet";
import type { AppData, Units } from "../lib/types";
import { designs, type Design, type Theme } from "../lib/theme";

const appVersion = "0.1.0";

function goalLabel(value: "lose" | "maintain" | "gain"): string {
  if (value === "lose") return "Cutting";
  if (value === "gain") return "Bulking";
  return "Maintenance";
}

export function You({
  install,
  theme,
  onThemeChange,
  design,
  onDesignChange,
}: {
  install: ReturnType<typeof useInstallPrompt>;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  design: Design;
  onDesignChange: (design: Design) => void;
}) {
  const { data, updateSettings, importData, clearAll, notify } = useRyuk();
  const [goalOpen, setGoalOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const [pendingName, setPendingName] = useState("");
  const [importError, setImportError] = useState("");
  const [installHelp, setInstallHelp] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  if (!data) return null;

  const { targets, goal, ai, units } = data.settings;
  const unit = weightUnit(units);
  const rate = toDisplayRate(goal.rateKgPerWeek, units);
  const latestWeight = data.weights.reduce(
    (latest, weight) => (!latest || weight.date > latest.date ? weight : latest),
    undefined as (typeof data.weights)[number] | undefined,
  );
  const configured = Boolean(ai.model.trim() && ai.baseUrl.trim());
  let aiHost = "";
  try {
    aiHost = new URL(ai.baseUrl).host;
  } catch {
    aiHost = ai.baseUrl;
  }

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError("");
    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      setPendingImport(parsed);
      setPendingName(file.name);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "That backup could not be read.");
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    importData(pendingImport);
    setPendingImport(null);
    setPendingName("");
  };

  const exportData = () => {
    downloadBackup(data);
    notify("Backup downloaded.");
  };

  const changeUnits = (next: Units) => {
    if (next === units) return;
    updateSettings({ units: next });
  };

  const installApp = async () => {
    const outcome = await install.install();
    if (outcome === "accepted") notify("Ryuk is installed.");
    if (outcome === "unavailable") setInstallHelp(true);
  };

  const pendingDates = pendingImport
    ? pendingImport.entries.reduce(
        (range, entry) => ({
          first: !range.first || entry.date < range.first ? entry.date : range.first,
          last: !range.last || entry.date > range.last ? entry.date : range.last,
        }),
        { first: "", last: "" },
      )
    : null;

  return (
    <div className="page page--you">
      <header className="page-head">
        <div>
          <h1>You</h1>
        </div>
      </header>

      <section className="you-budget" aria-labelledby="budget-heading">
        <div className="you-budget__head">
          <span className="eyebrow" id="budget-heading">
            Daily budget
          </span>
          <button type="button" className="text-button" onClick={() => setGoalOpen(true)}>
            Edit
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="you-budget__number">
          <strong>{formatCalories(targets.calories)}</strong>
          <span>kcal</span>
        </div>
        <div className="you-budget__macros">
          <span>
            <strong>{formatNutrientValue(targets.protein)}</strong> protein
          </span>
          <span>
            <strong>{formatNutrientValue(targets.carbs)}</strong> carbs
          </span>
          <span>
            <strong>{formatNutrientValue(targets.fat)}</strong> fat
          </span>
          <span>
            <strong>{formatNutrientValue(targets.fiber)}</strong> fiber
          </span>
        </div>
        <p className="you-budget__note">
          {goalLabel(goal.kind)}
          {goal.kind !== "maintain" ? ` · ${trimNumber(rate, 2)} ${unit} per week` : ""}
          {latestWeight ? ` · last weight ${formatWeight(latestWeight.weightKg, units)} ${unit}` : ""}
        </p>
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>Preferences</h2>
        </div>
        <div className="settings-group">
          <div className="settings-row settings-row--units">
            <span className="settings-row__icon">
              <Ruler size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__main">
              <strong>Units</strong>
              <small>Weight and height</small>
            </span>
            <div className="unit-switch" role="group" aria-label="Units">
              <button
                type="button"
                className={units === "metric" ? "is-active" : ""}
                aria-pressed={units === "metric"}
                onClick={() => changeUnits("metric")}
              >
                Metric
              </button>
              <button
                type="button"
                className={units === "imperial" ? "is-active" : ""}
                aria-pressed={units === "imperial"}
                onClick={() => changeUnits("imperial")}
              >
                Imperial
              </button>
            </div>
          </div>
          <div className="settings-row settings-row--units">
            <span className="settings-row__icon">
              <Palette size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__main">
              <strong>Design</strong>
              <small>Lettering, colors and layout</small>
            </span>
            <div className="unit-switch" role="group" aria-label="Design">
              {designs.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={design === option.id ? "is-active" : ""}
                  aria-pressed={design === option.id}
                  onClick={() => onDesignChange(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="settings-row settings-row--units">
            <span className="settings-row__icon">
              {theme === "dark" ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
            </span>
            <span className="settings-row__main">
              <strong>Appearance</strong>
              <small>Saved on this device</small>
            </span>
            <div className="unit-switch" role="group" aria-label="Appearance">
              {(["dark", "light"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  className={theme === option ? "is-active" : ""}
                  aria-pressed={theme === option}
                  onClick={() => onThemeChange(option)}
                >
                  {option === "dark" ? "Dark" : "Light"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>AI model</h2>
          <span>Bring your own model</span>
        </div>
        <div className={configured ? "ai-status is-ready" : "ai-status"}>
          <span className="ai-status__icon">
            <KeyRound size={18} aria-hidden="true" />
          </span>
          <div className="ai-status__main">
            <span className="ai-status__label">{configured ? "Connected" : "Not connected"}</span>
            <strong>{configured ? `${ai.model}${ai.reasoning ? " · reasoning" : ""}` : "No model yet"}</strong>
            <small>{configured ? aiHost : "Photos and descriptions stay local until you connect one."}</small>
          </div>
          <button type="button" className="button button--outline button--small" onClick={() => setAiOpen(true)}>
            {configured ? "Manage" : "Connect"}
          </button>
        </div>
        <p className="settings-footnote">
          API keys live in the .env file on your Ryuk server. Meal requests pass through it to the provider you choose.
        </p>
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>Your data</h2>
          <span>
            {data.entries.length} {data.entries.length === 1 ? "meal" : "meals"} on this device
          </span>
        </div>
        <div className="settings-group">
          <button type="button" className="settings-row settings-row--button" onClick={exportData}>
            <span className="settings-row__icon">
              <Download size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__main">
              <strong>Export a backup</strong>
              <small>JSON file</small>
            </span>
            <ArrowRight size={17} className="settings-row__end" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="settings-row settings-row--button"
            onClick={() => importRef.current?.click()}
          >
            <span className="settings-row__icon">
              <Upload size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__main">
              <strong>Import a backup</strong>
              <small>Replaces the diary on this device</small>
            </span>
            <ArrowRight size={17} className="settings-row__end" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="settings-row settings-row--button settings-row--danger"
            onClick={() => setClearOpen(true)}
          >
            <span className="settings-row__icon">
              <Trash2 size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__main">
              <strong>Delete everything</strong>
              <small>Meals, weights, targets and settings</small>
            </span>
            <ArrowRight size={17} className="settings-row__end" aria-hidden="true" />
          </button>
        </div>
        <input
          ref={importRef}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            void importFile(file);
          }}
        />
        {importError ? (
          <p className="settings-error" role="alert">
            {importError}
          </p>
        ) : null}
        <p className="settings-footnote">
          A backup is the only copy that survives clearing your browser or moving to another device.
        </p>
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>App</h2>
          <span>Ryuk {appVersion}</span>
        </div>
        <div className="settings-group">
          <div className="settings-row">
            <span className="settings-row__icon">
              <Database size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__main">
              <strong>Data location</strong>
              <small>IndexedDB and a local mirror</small>
            </span>
            <span className="settings-badge">This browser</span>
          </div>

          {install.installed ? (
            <div className="settings-row">
              <span className="settings-row__icon">
                <Check size={17} aria-hidden="true" />
              </span>
              <span className="settings-row__main">
                <strong>Installed app</strong>
                <small>Opens without browser chrome</small>
              </span>
              <span className="settings-badge settings-badge--green">Installed</span>
            </div>
          ) : (
            <button
              type="button"
              className="settings-row settings-row--button"
              onClick={() => {
                if (install.canInstall) void installApp();
                else setInstallHelp((value) => !value);
              }}
            >
              <span className="settings-row__icon">
                <MonitorDown size={17} aria-hidden="true" />
              </span>
              <span className="settings-row__main">
                <strong>{install.canInstall ? "Install Ryuk" : "Add to home screen"}</strong>
                <small>Works offline once opened</small>
              </span>
              <ArrowRight size={17} className="settings-row__end" aria-hidden="true" />
            </button>
          )}
        </div>

        {installHelp && !install.installed ? (
          <p className="install-help">
            {install.isIos
              ? "Open the Share menu in Safari, then choose Add to Home Screen."
              : "Open your browser menu and choose Install app or Add to Home Screen."}
          </p>
        ) : null}

        <p className="privacy-note">
          No account, no analytics and no third-party diary service. Food reference values are approximations. This is
          not medical advice.
        </p>
      </section>

      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />

      <Sheet open={aiOpen} title="AI model" eyebrow="Your provider" onClose={() => setAiOpen(false)}>
        <div className="ai-settings">
          <p>
            Use any OpenAI-compatible endpoint with vision support.
          </p>
          <AiConnectionForm
            onSaved={() => setAiOpen(false)}
            submitLabel="Save model"
          />
        </div>
      </Sheet>

      <ConfirmSheet
        open={Boolean(pendingImport)}
        title="Replace this diary?"
        eyebrow={pendingName ? `From ${pendingName}` : "Import backup"}
        confirmLabel="Import backup"
        onConfirm={confirmImport}
        onClose={() => setPendingImport(null)}
      >
        {pendingImport ? (
          <div className="confirm-copy">
            <p>
              The backup holds <strong>{pendingImport.entries.length} meals</strong> and{" "}
              <strong>{pendingImport.weights.length} weigh-ins</strong>.
            </p>
            {pendingDates?.first ? (
              <p>
                It covers {formatDateLong(pendingDates.first)} to {formatDateLong(pendingDates.last)}.
              </p>
            ) : null}
            <p>Everything currently in this browser will be replaced.</p>
          </div>
        ) : null}
      </ConfirmSheet>

      <ConfirmSheet
        open={clearOpen}
        danger
        title="Delete everything?"
        eyebrow="There is no undo"
        confirmLabel="Delete my diary"
        onConfirm={() => {
          void clearAll();
          setClearOpen(false);
        }}
        onClose={() => setClearOpen(false)}
      >
        <div className="confirm-copy">
          <p>
            This removes every meal, weigh-in, target and setting from this browser.
          </p>
          <p>Export a backup first if you might want any of it back.</p>
        </div>
      </ConfirmSheet>
    </div>
  );
}
