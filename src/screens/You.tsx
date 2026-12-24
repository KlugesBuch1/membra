import { useRef, useState } from "react";
import {
  Download,
  MonitorDown,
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
import { toDisplayRate, trimNumber, weightUnit } from "../lib/units";
import { useInstallPrompt } from "../lib/useInstallPrompt";
import { GoalSheet } from "../flows/GoalSheet";
import type { AppData, Units } from "../lib/types";
import { designs, type Design, type Theme } from "../lib/theme";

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
  const [importError, setImportError] = useState("");
  const [installHelp, setInstallHelp] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  if (!data) return null;

  const { targets, goal, ai, units } = data.settings;
  const unit = weightUnit(units);
  const rate = toDisplayRate(goal.rateKgPerWeek, units);
  const configured = Boolean(ai.model.trim() && ai.baseUrl.trim());

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setImportError("");
    try {
      const text = await file.text();
      const parsed = parseBackup(text);
      setPendingImport(parsed);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "That backup could not be read.");
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    importData(pendingImport);
    setPendingImport(null);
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
        <h1>You</h1>
      </header>

      <section className="you-budget" aria-labelledby="budget-heading">
        <div className="you-budget__head">
          <span className="eyebrow" id="budget-heading">
            Daily budget
          </span>
          <button type="button" className="text-button" onClick={() => setGoalOpen(true)}>
            Edit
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
          {goal.kind !== "maintain" ? `, ${trimNumber(rate, 2)} ${unit} a week` : ""}
        </p>
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>Preferences</h2>
        </div>
        <div className="settings-group">
          <div className="settings-row settings-row--units">
            <span className="settings-row__main">
              <strong>Units</strong>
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
            <span className="settings-row__main">
              <strong>Design</strong>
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
            <span className="settings-row__main">
              <strong>Appearance</strong>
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
          {!install.installed ? (
            <button
              type="button"
              className="settings-row settings-row--button"
              onClick={() => {
                if (install.canInstall) void installApp();
                else setInstallHelp((value) => !value);
              }}
            >
              <span className="settings-row__main">
                <strong>{install.canInstall ? "Install Ryuk" : "Add to home screen"}</strong>
              </span>
              <MonitorDown size={17} className="settings-row__end" aria-hidden="true" />
            </button>
          ) : null}
        </div>
        {installHelp && !install.installed ? (
          <p className="install-help">
            {install.isIos
              ? "Open the Share menu in Safari, then choose Add to Home Screen."
              : "Open your browser menu and choose Install app or Add to Home Screen."}
          </p>
        ) : null}
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>AI model</h2>
        </div>
        <div className="ai-status">
          <strong>{configured ? ai.model : "Not connected"}</strong>
          <button type="button" className="button button--outline button--small" onClick={() => setAiOpen(true)}>
            {configured ? "Manage" : "Connect"}
          </button>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-heading">
          <h2>Your data</h2>
        </div>
        <div className="settings-group">
          <button type="button" className="settings-row settings-row--button" onClick={exportData}>
            <span className="settings-row__main">
              <strong>Export a backup</strong>
            </span>
            <Download size={17} className="settings-row__end" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="settings-row settings-row--button"
            onClick={() => importRef.current?.click()}
          >
            <span className="settings-row__main">
              <strong>Import a backup</strong>
            </span>
            <Upload size={17} className="settings-row__end" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="settings-row settings-row--button settings-row--danger"
            onClick={() => setClearOpen(true)}
          >
            <span className="settings-row__main">
              <strong>Delete everything</strong>
            </span>
            <Trash2 size={17} className="settings-row__end" aria-hidden="true" />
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
          Your diary lives only in this browser, so keep a backup. Food values are estimates, not medical advice.
        </p>
      </section>

      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />

      <Sheet open={aiOpen} title="AI model" onClose={() => setAiOpen(false)}>
        <AiConnectionForm onSaved={() => setAiOpen(false)} submitLabel="Save model" />
      </Sheet>

      <ConfirmSheet
        open={Boolean(pendingImport)}
        title="Replace this diary?"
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
        confirmLabel="Delete my diary"
        onConfirm={() => {
          void clearAll();
          setClearOpen(false);
        }}
        onClose={() => setClearOpen(false)}
      >
        <div className="confirm-copy">
          <p>
            This removes every meal, weigh-in, target and setting from this browser. There is no undo.
          </p>
          <p>Export a backup first if you might want any of it back.</p>
        </div>
      </ConfirmSheet>
    </div>
  );
}
