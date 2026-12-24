export type Theme = "dark" | "light";

// Each design is a stylesheet in src/designs, scoped to html[data-design="<id>"]. The first is the default.
export const designs = [
  { id: "ledger", label: "Ledger" },
  { id: "gaunt", label: "Gaunt" },
] as const;

export type Design = (typeof designs)[number]["id"];

const THEME_KEY = "membra:theme";
const DESIGN_KEY = "membra:design";

export function readTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function readDesign(): Design {
  try {
    const stored = localStorage.getItem(DESIGN_KEY);
    return designs.find((design) => design.id === stored)?.id ?? designs[0].id;
  } catch {
    return designs[0].id;
  }
}

export function applyLook(theme: Theme, design: Design): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.design = design;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", getComputedStyle(root).getPropertyValue("--paper").trim());
  try {
    localStorage.setItem(THEME_KEY, theme);
    localStorage.setItem(DESIGN_KEY, design);
  } catch {
    // The look still applies for this session when storage is blocked.
  }
}
