import { dateKey } from "./date";
import { normalizeAppData } from "./storage";
import type { AppData } from "./types";

const maxBackupCharacters = 20 * 1024 * 1024;

export type BackupFile = {
  format: "membra-backup";
  version: 1;
  createdAt: string;
  data: AppData;
};

export function makeBackup(data: AppData): BackupFile {
  return {
    format: "membra-backup",
    version: 1,
    createdAt: new Date().toISOString(),
    data: {
      ...data,
      settings: {
        ...data.settings,
        ai: {
          ...data.settings.ai,
          apiKey: "",
        },
      },
    },
  };
}

export function backupFileName(date = new Date()): string {
  return `membra-backup-${dateKey(date)}.json`;
}

export function backupText(data: AppData): string {
  return JSON.stringify(makeBackup(data), null, 2);
}

export function downloadBackup(data: AppData): void {
  const blob = new Blob([backupText(data)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = backupFileName();
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseBackup(raw: string): AppData {
  if (raw.length > maxBackupCharacters) {
    throw new Error("That backup is too large to import.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  if (!parsed || typeof parsed !== "object") {
    throw new Error("That file is not a Membra backup.");
  }
  const record = parsed as Record<string, unknown>;
  const data = record.data && typeof record.data === "object" ? record.data : parsed;
  return normalizeAppData(data);
}
