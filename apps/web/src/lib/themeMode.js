export const THEME_STORAGE_KEY = "dobook_theme";
export const THEME_EXPLICIT_KEY = "dobook_theme_explicit";
export const WAKE_STORAGE_KEY = "dobook_woke";

// A preference is "light", "dark" or "auto" (follow the OS). A resolved theme is
// only ever "light" or "dark". Without an explicit choice the app stays light,
// as it always has, so customer pages never flip dark for a visitor's OS setting.
export function normalizeTheme(value) {
  const s = String(value || "").trim().toLowerCase();
  if (s === "dark" || s === "light") return s;
  return null;
}

export function normalizePref(value) {
  const s = String(value || "").trim().toLowerCase();
  return s === "dark" || s === "light" || s === "auto" ? s : null;
}

function systemDark() {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function resolveTheme(pref) {
  const p = normalizePref(pref) || "light";
  if (p === "auto") return systemDark() ? "dark" : "light";
  return p;
}

export function getThemePref() {
  if (typeof window === "undefined") return "light";
  try {
    const explicit = window.localStorage.getItem(THEME_EXPLICIT_KEY) === "1";
    if (!explicit) return "light";
    return normalizePref(window.localStorage.getItem(THEME_STORAGE_KEY)) || "light";
  } catch {
    return "light";
  }
}

export function getPreferredTheme() {
  return resolveTheme(getThemePref());
}

export function getCurrentTheme() {
  if (typeof document === "undefined") return "light";
  if (document.documentElement.classList.contains("dark")) return "dark";
  return normalizeTheme(document.documentElement.getAttribute("data-theme")) || "light";
}

// Accepts a preference ("auto" too) and paints the resolved theme.
export function applyTheme(theme, { persist = false } = {}) {
  if (typeof document === "undefined") return;
  const pref = normalizePref(theme) || "light";
  const next = resolveTheme(pref);
  const root = document.documentElement;
  root.setAttribute("data-theme", next);
  root.setAttribute("data-theme-pref", pref);
  root.classList.toggle("dark", next === "dark");
  if (!persist) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    window.localStorage.setItem(THEME_EXPLICIT_KEY, "1");
  } catch {
    // storage blocked: the choice lasts for this page only
  }
}

export function toggleTheme({ persist = true } = {}) {
  const next = getCurrentTheme() === "dark" ? "light" : "dark";
  applyTheme(next, { persist });
  return next;
}

// Runs inline in <head> before first paint (layout.jsx): no flash of the wrong
// theme, and decides whether today's dashboard opening is due. Keep it ES5 and
// in step with the functions above.
export const THEME_BOOT_SCRIPT = `(function(){var d=document.documentElement,p="light";try{if(localStorage.getItem("${THEME_EXPLICIT_KEY}")==="1"){var s=localStorage.getItem("${THEME_STORAGE_KEY}");if(s==="light"||s==="dark"||s==="auto")p=s;}}catch(e){}var k=p==="dark"||(p==="auto"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches);d.setAttribute("data-theme",k?"dark":"light");d.setAttribute("data-theme-pref",p);if(k)d.classList.add("dark");try{if(location.pathname.indexOf("/dashboard")===0){var t=new Date(),day=t.getFullYear()+"-"+(t.getMonth()+1)+"-"+t.getDate();if(localStorage.getItem("${WAKE_STORAGE_KEY}")!==day)d.classList.add("wake-pending");}}catch(e){}})();`;
