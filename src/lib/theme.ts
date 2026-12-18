export type Theme = "dark" | "light";

const THEME_KEY = "membra:theme";

const themeColor: Record<Theme, string> = {
  dark: "#0e0e0d",
  light: "#f6f6f3",
};

export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", themeColor[theme]);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The theme still applies for this session when storage is blocked.
  }
}
