"use client";

import { forwardRef, useImperativeHandle, useRef, useState } from "react";

const Arrow = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h13M13 6l6 6-6 6" />
  </svg>
);
const Ring = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <path d="M12 3a9 9 0 1 0 9 9" />
  </svg>
);

/**
 * Slide to confirm: a deliberate slide replaces a click for consequential actions.
 * onDone() resolves true on success (the caller removes this control) or false to spring back.
 * Keyboard: Right Arrow steps a quarter, End completes, Left/Home/Escape resets.
 */
const SlideToConfirm = forwardRef(function SlideToConfirm({ label, onDone, className = "" }, ref) {
  const trackRef = useRef(null);
  const knobRef = useRef(null);
  const st = useRef({ x: 0, start: 0, startX: 0, dragging: false, working: false });
  const [working, setWorking] = useState(false);

  useImperativeHandle(ref, () => ({ focus: () => knobRef.current?.focus(), knob: () => knobRef.current }));

  const max = () => {
    const t = trackRef.current;
    const k = knobRef.current;
    return t && k ? Math.max(1, t.clientWidth - k.offsetWidth - 6) : 1;
  };
  const set = (v) => {
    const s = st.current;
    s.x = Math.min(max(), Math.max(0, v));
    const p = s.x / max();
    trackRef.current.style.setProperty("--x", `${s.x}px`);
    trackRef.current.style.setProperty("--p", p.toFixed(3));
    knobRef.current.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    knobRef.current.setAttribute("aria-valuetext", p >= 1 ? "Done" : `${Math.round(p * 100)} percent`);
  };
  const back = () => {
    trackRef.current.classList.add("back");
    set(0);
    setTimeout(() => trackRef.current?.classList.remove("back"), 520);
  };
  const complete = async () => {
    const s = st.current;
    if (s.working) return;
    s.working = true;
    set(max());
    setWorking(true);
    let ok = false;
    try { ok = await onDone(); } catch { ok = false; }
    s.working = false;
    if (!trackRef.current) return; // unmounted on success
    setWorking(false);
    if (!ok) back();
  };

  const onPointerDown = (e) => {
    const s = st.current;
    if (s.working) return;
    s.dragging = true;
    s.start = e.clientX;
    s.startX = s.x;
    knobRef.current.setPointerCapture(e.pointerId);
    trackRef.current.classList.add("dragging");
    trackRef.current.classList.remove("back");
  };
  const onPointerMove = (e) => { const s = st.current; if (s.dragging) set(s.startX + e.clientX - s.start); };
  const end = () => {
    const s = st.current;
    if (!s.dragging) return;
    s.dragging = false;
    trackRef.current.classList.remove("dragging");
    if (s.x >= max() * 0.94) complete(); else back();
  };
  const onKeyDown = (e) => {
    const s = st.current;
    if (s.working) return;
    const step = max() / 4;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); set(s.x + step); if (s.x >= max()) complete(); }
    else if (["ArrowLeft", "ArrowDown", "Home", "Escape"].includes(e.key)) { e.preventDefault(); back(); }
    else if (e.key === "End" || e.key === "Enter") { e.preventDefault(); complete(); }
  };

  return (
    <div ref={trackRef} className={`db-slide ${working ? "working" : ""} ${className}`}>
      <span className="sa-fill" />
      <span className="sa-label">{label}</span>
      <button
        ref={knobRef}
        type="button"
        className="sa-knob"
        role="slider"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        aria-valuetext="Not done"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onKeyDown={onKeyDown}
      >
        {working ? <Ring /> : <Arrow />}
      </button>
    </div>
  );
});

export default SlideToConfirm;
