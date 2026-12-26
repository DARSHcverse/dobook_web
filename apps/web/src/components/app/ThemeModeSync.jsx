"use client";

import { useEffect } from "react";
import { applyTheme, getThemePref, THEME_STORAGE_KEY } from "@/lib/themeMode";

export default function ThemeModeSync() {
  useEffect(() => {
    applyTheme(getThemePref());

    // Another tab changed the theme.
    const onStorage = (e) => {
      if (!e || e.key !== THEME_STORAGE_KEY) return;
      applyTheme(getThemePref());
    };
    // "Auto" follows the OS while the page is open.
    const media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const onSystem = () => {
      if (getThemePref() === "auto") applyTheme("auto");
    };

    window.addEventListener("storage", onStorage);
    media?.addEventListener?.("change", onSystem);
    return () => {
      window.removeEventListener("storage", onStorage);
      media?.removeEventListener?.("change", onSystem);
    };
  }, []);

  return null;
}
