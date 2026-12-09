export const shortMonths = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const weekdayLong = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekdayShort = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function dateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function addDays(key: string, days: number): string {
  const date = fromDateKey(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function todayKey(): string {
  return dateKey(new Date());
}

export function yesterdayKey(): string {
  return addDays(todayKey(), -1);
}

export function isToday(key: string): boolean {
  return key === todayKey();
}

export function isFuture(key: string): boolean {
  return key > todayKey();
}

export function formatDateLong(key: string): string {
  const date = fromDateKey(key);
  return `${weekdayLong[date.getDay()]}, ${date.getDate()} ${shortMonths[date.getMonth()]}`;
}

export function formatDateShort(key: string): string {
  const date = fromDateKey(key);
  return `${weekdayShort[date.getDay()]} ${date.getDate()} ${shortMonths[date.getMonth()]}`;
}

export function formatDateNumeric(key: string): string {
  const date = fromDateKey(key);
  return `${String(date.getDate()).padStart(2, "0")} ${shortMonths[date.getMonth()]}`;
}

export function relativeDate(key: string): string {
  if (key === todayKey()) return "Today";
  if (key === yesterdayKey()) return "Yesterday";
  return formatDateShort(key);
}

export function weekdayNarrow(key: string): string {
  const date = fromDateKey(key);
  return weekdayShort[date.getDay()].slice(0, 2);
}

export function dayNumber(key: string): number {
  return fromDateKey(key).getDate();
}

export function lastNDays(endKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    keys.push(addDays(endKey, -index));
  }
  return keys;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function monthKey(key: string): string {
  return key.slice(0, 7);
}

export function daysBetween(start: string, end: string): number {
  return Math.round((fromDateKey(end).getTime() - fromDateKey(start).getTime()) / 86400000);
}
