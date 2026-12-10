"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

interface ThemeContextValue {
  theme: "light" | "dark";
  toggleTheme: () => void;
  refreshStore: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);
const THEME_KEY = "liga_admin_theme_v1";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const applyTheme = useCallback((next: "light" | "dark") => {
    setTheme(next);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", next);
    }
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") applyTheme(saved);
    } catch {
      // ignore
    }
  }, [applyTheme]);

  const toggleTheme = useCallback(() => {
    applyTheme(theme === "light" ? "dark" : "light");
  }, [applyTheme, theme]);

  const refreshStore = useCallback(async () => {}, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, refreshStore }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useStore must be used inside ThemeProvider");
  return ctx;
}
