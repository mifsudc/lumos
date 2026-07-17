import { useEffect, useState } from "react";
import type { UiThemeMode } from "../settings.ts";

const storageKey = "light-sculpture-ui-theme";

export const useUiThemeMode = () => {
  const [uiThemeMode, setUiThemeMode] = useState<UiThemeMode>(() => {
    const queryTheme = new URLSearchParams(window.location.search).get("theme");

    if (queryTheme === "light" || queryTheme === "dark") {
      return queryTheme;
    }

    const stored = localStorage.getItem(storageKey);

    if (stored === "light" || stored === "dark") {
      return stored;
    }

    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  });

  useEffect(() => {
    localStorage.setItem(storageKey, uiThemeMode);
  }, [uiThemeMode]);

  const toggleUiThemeMode = () => {
    setUiThemeMode((current) => (current === "dark" ? "light" : "dark"));
  };

  return { toggleUiThemeMode, uiThemeMode };
};
