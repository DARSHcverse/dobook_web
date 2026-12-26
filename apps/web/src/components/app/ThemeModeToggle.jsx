"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

import { applyTheme, getCurrentTheme, getThemePref } from "@/lib/themeMode";
import { setThemeWithWave } from "@/lib/themeWave";
import { useGlassSkin } from "@/components/glass/useGlass";

// Light/dark toggle for the marketing pages: a glass button that switches
// behind DoBook's colour wave (instant under reduced motion).
export default function ThemeModeToggle({ className = "", showLabel = true }) {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState("light");
  const glass = useGlassSkin();

  useEffect(() => {
    applyTheme(getThemePref());
    setTheme(getCurrentTheme());
    setMounted(true);
    const mo = new MutationObserver(() => setTheme(getCurrentTheme()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => mo.disconnect();
  }, []);

  const isDark = theme === "dark";
  const label = isDark ? "Light mode" : "Dark mode";

  if (!mounted) return null;

  return (
    <button
      ref={glass}
      type="button"
      className={`db-theme-btn inline-flex items-center justify-center border bg-background text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 ${className}`}
      onClick={(e) => setThemeWithWave(isDark ? "light" : "dark", e.currentTarget)}
      aria-label={label}
    >
      {isDark ? (
        <Sun className={`h-4 w-4 ${showLabel ? "mr-2" : ""}`} />
      ) : (
        <Moon className={`h-4 w-4 ${showLabel ? "mr-2" : ""}`} />
      )}
      {showLabel ? label : null}
    </button>
  );
}
