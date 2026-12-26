"use client";

import { useEffect, useRef, useState } from "react";

// Last text shown per key, so a number rolls from where it was (from zeros the first time).
const last = new Map();
const isDigit = (c) => c >= "0" && c <= "9";

function Digits({ text, prev }) {
  const [rolled, setRolled] = useState(prev === text);
  useEffect(() => {
    if (rolled) return undefined;
    // Two frames after mount so the roll animates; the timer is a floor so the true
    // number always lands even when frames are paused (background tab, busy thread).
    let b = 0;
    const roll = () => setRolled(true);
    const a = requestAnimationFrame(() => { b = requestAnimationFrame(roll); });
    const t = setTimeout(roll, 120);
    return () => { cancelAnimationFrame(a); cancelAnimationFrame(b); clearTimeout(t); };
  }, [rolled]);

  const chars = [...text];
  const before = [...prev];
  return (
    <span className="odo" aria-hidden="true">
      {chars.map((c, i) => {
        if (!isDigit(c)) return <span key={i} className="odo-d">{c}</span>;
        const fromRight = chars.length - i;
        const p = before[before.length - fromRight];
        const start = p && isDigit(p) ? +p : 0;
        const at = rolled ? +c : start;
        return (
          <span key={i} className="odo-d">
            <span
              className="odo-s"
              style={{ transform: `translateY(${-at * 1.15}em)`, transitionDelay: `${(fromRight - 1) * 55}ms` }}
            >
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Rolling number. Digits roll; $ , . : stay still; screen readers get the plain text. */
export default function Odometer({ id, value }) {
  const text = String(value ?? "");
  const from = useRef(null);
  if (!from.current || from.current.text !== text) {
    from.current = { text, prev: last.has(id) ? last.get(id) : text.replace(/\d/g, "0") };
  }
  useEffect(() => { last.set(id, text); }, [id, text]);
  return (
    <span className="odo-wrap">
      <span className="odo-sr">{text}</span>
      <Digits key={text} text={text} prev={from.current.prev} />
    </span>
  );
}
