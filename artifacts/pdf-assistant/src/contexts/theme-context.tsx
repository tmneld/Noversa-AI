import React, { createContext, useContext, useEffect, useState } from "react";

export type ThemeMode = "dark" | "light";
export type ThemeColor = "purple" | "blue" | "teal" | "rose" | "amber" | "green";

export interface ThemeColors {
  primary: string;
  accent: string;
  sidebarPrimary: string;
}

export const COLOR_MAP: Record<ThemeColor, ThemeColors & { label: string; hex: string }> = {
  purple: { label: "Purple",  hex: "#7c5bf1", primary: "250 84% 65%", accent: "280 84% 65%", sidebarPrimary: "250 84% 65%" },
  blue:   { label: "Blue",    hex: "#3b7aed", primary: "220 80% 58%", accent: "240 80% 63%", sidebarPrimary: "220 80% 58%" },
  teal:   { label: "Teal",    hex: "#16a9a0", primary: "177 73% 37%", accent: "190 70% 42%", sidebarPrimary: "177 73% 37%" },
  rose:   { label: "Rose",    hex: "#e84b6e", primary: "345 78% 60%", accent: "325 78% 62%", sidebarPrimary: "345 78% 60%" },
  amber:  { label: "Amber",   hex: "#f59e0b", primary: "38 92% 50%",  accent: "28 92% 52%",  sidebarPrimary: "38 92% 50%" },
  green:  { label: "Green",   hex: "#22c55e", primary: "142 71% 45%", accent: "158 65% 48%", sidebarPrimary: "142 71% 45%" },
};

const LIGHT_VARS: Record<string, string> = {
  "--background":              "220 20% 97%",
  "--foreground":              "230 30% 10%",
  "--border":                  "220 15% 86%",
  "--input":                   "220 15% 86%",
  "--card":                    "0 0% 100%",
  "--card-foreground":         "230 30% 10%",
  "--card-border":             "220 15% 88%",
  "--popover":                 "0 0% 100%",
  "--popover-foreground":      "230 30% 10%",
  "--popover-border":          "220 15% 88%",
  "--secondary":               "220 15% 90%",
  "--secondary-foreground":    "230 30% 10%",
  "--muted":                   "220 15% 90%",
  "--muted-foreground":        "215 15% 44%",
  "--sidebar":                 "220 20% 94%",
  "--sidebar-foreground":      "230 30% 10%",
  "--sidebar-border":          "220 15% 86%",
  "--sidebar-accent":          "220 15% 88%",
  "--sidebar-accent-foreground":"230 30% 10%",
};

const STORAGE_KEY = "noversa-theme";

interface ThemeContextValue {
  mode: ThemeMode;
  color: ThemeColor;
  setMode: (m: ThemeMode) => void;
  setColor: (c: ThemeColor) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  color: "purple",
  setMode: () => {},
  setColor: () => {},
});

function applyTheme(mode: ThemeMode, color: ThemeColor) {
  const root = document.documentElement;
  const colors = COLOR_MAP[color];

  if (mode === "light") {
    root.classList.add("light");
    root.classList.remove("dark");
    for (const [k, v] of Object.entries(LIGHT_VARS)) {
      root.style.setProperty(k, v);
    }
  } else {
    root.classList.add("dark");
    root.classList.remove("light");
    for (const k of Object.keys(LIGHT_VARS)) {
      root.style.removeProperty(k);
    }
  }

  root.style.setProperty("--primary", colors.primary);
  root.style.setProperty("--accent", colors.accent);
  root.style.setProperty("--sidebar-primary", colors.sidebarPrimary);
  root.style.setProperty("--sidebar-ring", colors.sidebarPrimary);
  root.style.setProperty("--ring", colors.primary);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return saved.mode ?? "dark";
    } catch { return "dark"; }
  });
  const [color, setColorState] = useState<ThemeColor>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return saved.color ?? "purple";
    } catch { return "purple"; }
  });

  useEffect(() => {
    applyTheme(mode, color);
  }, [mode, color]);

  const setMode = (m: ThemeMode) => {
    setModeState(m);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, mode: m }));
  };

  const setColor = (c: ThemeColor) => {
    setColorState(c);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, color: c }));
  };

  return (
    <ThemeContext.Provider value={{ mode, color, setMode, setColor }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
