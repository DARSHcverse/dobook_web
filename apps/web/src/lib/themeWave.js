"use client";

import { applyTheme, resolveTheme, getCurrentTheme } from "@/lib/themeMode";

const reduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Switch theme behind a 900ms wash of DoBook's colours; the swap happens at
// 400ms while the wash covers the page. Reduced motion: instant swap.
export function setThemeWithWave(pref, fromEl) {
  if (typeof document === "undefined") return;
  const same = resolveTheme(pref) === getCurrentTheme();
  if (same || reduced() || !document.body.animate) {
    applyTheme(pref, { persist: true });
    return;
  }
  const r = fromEl ? fromEl.getBoundingClientRect() : { left: window.innerWidth - 40, top: 20, width: 0, height: 0 };
  const wave = document.createElement("div");
  wave.className = "db-theme-wave";
  wave.setAttribute("aria-hidden", "true");
  document.body.append(wave);
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  wave.style.transformOrigin = `${x + window.innerWidth * 0.2}px ${y + window.innerHeight * 0.2}px`;
  const anim = wave.animate(
    [
      { opacity: 0, transform: "scale(.15) rotate(-40deg)" },
      { opacity: 0.92, transform: "scale(1.1) rotate(0deg)", offset: 0.45 },
      { opacity: 0, transform: "scale(1.6) rotate(30deg)" },
    ],
    { duration: 900, easing: "cubic-bezier(.4,0,.2,1)" },
  );
  setTimeout(() => applyTheme(pref, { persist: true }), 400);
  anim.onfinish = () => wave.remove();
  anim.oncancel = () => wave.remove();
}
