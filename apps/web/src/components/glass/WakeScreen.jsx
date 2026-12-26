"use client";

import { useEffect, useRef, useState } from "react";
import Odometer from "@/components/glass/Odometer";
import SlideToConfirm from "@/components/glass/SlideToConfirm";
import { WAKE_STORAGE_KEY } from "@/lib/themeMode";

const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const touch = () => window.matchMedia && window.matchMedia("(hover: none)").matches;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "You're up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 22 ? "Good evening" : "Good night";
}

/**
 * Once a day per device: DoBook's dusk sky, a glass card with the time and a
 * greeting, and "Slide to open". The head script decides it is due before
 * first paint (html.wake-pending), so the dashboard never flashes first.
 */
export default function WakeScreen({ name = "", onDone }) {
  const [show, setShow] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const boxRef = useRef(null);
  const sliderRef = useRef(null);

  useEffect(() => {
    if (!document.documentElement.classList.contains("wake-pending")) return undefined;
    setShow(true);
    const t = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (show && !touch()) sliderRef.current?.focus();
  }, [show]);

  const finish = () => {
    document.documentElement.classList.remove("wake-pending");
    setShow(false);
    onDone?.();
  };

  const open = async () => {
    try { localStorage.setItem(WAKE_STORAGE_KEY, today()); } catch { /* private mode */ }
    const box = boxRef.current;
    const knob = sliderRef.current?.knob();
    const k = knob ? knob.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const x = k.left + k.width / 2;
    const y = k.top + k.height / 2;
    if (reduced() || !box.animate) {
      if (box.animate) await box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220 }).finished.catch(() => {});
      finish();
      return true;
    }
    // a ring of DoBook rose spreads from the knob while the sky clears from the inside out
    const ring = document.createElement("div");
    ring.className = "db-wake-ripple";
    ring.setAttribute("aria-hidden", "true");
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
    document.body.append(ring);
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    ring.animate([{ transform: "scale(1)", opacity: 1 }, { transform: `scale(${(far * 2.4) / 40})`, opacity: 0 }],
      { duration: 1100, easing: "cubic-bezier(.2,.7,.2,1)" }).onfinish = () => ring.remove();
    box.querySelector(".db-wake-card").animate([{ transform: "none", opacity: 1 }, { transform: "scale(1.08)", opacity: 0 }],
      { duration: 520, easing: "ease-in", fill: "forwards" });
    // The page's static sky (body::before) must go now, or it would show through the opening hole.
    document.documentElement.classList.remove("wake-pending");
    box.style.setProperty("--wake-x", `${x}px`);
    box.style.setProperty("--wake-y", `${y}px`);
    box.classList.add("opening");
    await box.animate([{ "--wake-r": "-90px" }, { "--wake-r": `${Math.ceil(far * 1.1)}px` }],
      { duration: 950, easing: "cubic-bezier(.55,0,.25,1)", fill: "forwards" }).finished.catch(() => {});
    finish();
    return true;
  };

  if (!show) return null;
  const first = String(name || "").trim();
  const time = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div ref={boxRef} className="db-wake" role="dialog" aria-modal="true" aria-labelledby="db-wake-hi">
      <div className="db-wake-sky" aria-hidden="true"><i /><i /><i /></div>
      <div className="db-wake-card">
        <span className="db-wake-logo"><img src="/brand/dobook-logo-trim.webp" alt="" width="274" height="112" /></span>
        <div className="db-wake-time" aria-hidden="true"><Odometer id="wake-time" value={time} /></div>
        <div className="db-wake-date">{date}</div>
        <h1 className="db-wake-hi" id="db-wake-hi">{first ? `${greeting()}, ${first}.` : `${greeting()}.`}</h1>
        <p className="db-wake-tag">Your bookings, ready when you are</p>
        <SlideToConfirm ref={sliderRef} label="Slide to open DoBook" onDone={open} />
      </div>
    </div>
  );
}
