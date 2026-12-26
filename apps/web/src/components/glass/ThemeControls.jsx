"use client";

import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { setThemeWithWave } from "@/lib/themeWave";
import { getCurrentTheme } from "@/lib/themeMode";
import { useGlassSkin, useThemePref } from "@/components/glass/useGlass";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * A segmented radiogroup whose glass "lens" springs to the chosen option and
 * squishes a little while pressed. Arrow keys move the choice (radio pattern).
 */
export function LensSegment({ options, value, onChange, label, className = "" }) {
  const groupRef = useRef(null);
  const lensRef = useRef(null);
  const first = useRef(true);

  const place = useCallback(() => {
    const group = groupRef.current;
    const lens = lensRef.current;
    if (!group || !lens) return;
    const on = group.querySelector('button[aria-checked="true"]');
    if (!on || !on.offsetWidth) return;
    if (first.current) lens.style.transition = "none";
    lens.style.width = `${on.offsetWidth}px`;
    lens.style.transform = `translateX(${on.offsetLeft}px)`;
    if (first.current) {
      lens.getBoundingClientRect();
      lens.style.transition = "";
      first.current = false;
    }
  }, []);

  useIsoLayoutEffect(() => { place(); }, [value, place]);
  useEffect(() => {
    const ro = new ResizeObserver(place);
    if (groupRef.current) ro.observe(groupRef.current);
    return () => ro.disconnect();
  }, [place]);

  const onKeyDown = (e) => {
    const i = options.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = (i + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = (i - 1 + options.length) % options.length;
    else return;
    e.preventDefault();
    const btn = groupRef.current?.querySelectorAll("button")[next];
    onChange(options[next].value, btn);
    btn?.focus();
  };

  const squish = (e) => {
    const b = e.target.closest("button");
    const lens = lensRef.current;
    if (b && lens && b.getAttribute("aria-checked") === "true") {
      lens.classList.add("squish");
      lens.style.transform += " scaleX(.94)";
    }
  };
  const release = () => { lensRef.current?.classList.remove("squish"); place(); };

  return (
    <div
      ref={groupRef}
      className={`db-seg ${className}`}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      onPointerDown={squish}
      onPointerUp={release}
      onPointerLeave={release}
    >
      <span ref={lensRef} className="db-seg-lens" aria-hidden="true" />
      {options.map((o) => {
        const checked = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={(e) => onChange(o.value, e.currentTarget)}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const THEME_OPTIONS = [
  { value: "auto", label: "Auto", icon: <Monitor aria-hidden="true" /> },
  { value: "light", label: "Light", icon: <Sun aria-hidden="true" /> },
  { value: "dark", label: "Dark", icon: <Moon aria-hidden="true" /> },
];

export function ThemeSegment() {
  const pref = useThemePref();
  return (
    <LensSegment
      className="db-theme-seg"
      label="Theme"
      options={THEME_OPTIONS}
      value={pref}
      onChange={(p, el) => setThemeWithWave(p, el)}
    />
  );
}

export function ThemeButton() {
  const glass = useGlassSkin();
  return (
    <button
      ref={glass}
      type="button"
      className="db-icon-btn db-theme-btn"
      aria-label="Switch light or dark"
      onClick={(e) => setThemeWithWave(getCurrentTheme() === "dark" ? "light" : "dark", e.currentTarget)}
    >
      <Moon className="moon" aria-hidden="true" />
      <Sun className="sun" aria-hidden="true" />
    </button>
  );
}
