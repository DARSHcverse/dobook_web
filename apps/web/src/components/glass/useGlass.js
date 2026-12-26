"use client";

import { useCallback, useEffect, useState } from "react";
import { liquid, skin } from "@/lib/glass";

// ref={useGlassSkin()} draws a glass body under the element once it mounts.
export function useGlassSkin() {
  return useCallback((el) => {
    if (el) skin(el);
  }, []);
}

// Live refraction for a floating bar (Chromium only; frosted CSS elsewhere).
export function useGlassLive(ref, depth = 28) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    return liquid(el, depth);
  }, [ref, depth]);
}

// The stored theme preference ("auto" | "light" | "dark"), kept in step with <html>.
export function useThemePref() {
  const [pref, setPref] = useState("light");
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setPref(root.getAttribute("data-theme-pref") || (root.classList.contains("dark") ? "dark" : "light"));
    read();
    const mo = new MutationObserver(read);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme-pref", "data-theme", "class"] });
    return () => mo.disconnect();
  }, []);
  return pref;
}
