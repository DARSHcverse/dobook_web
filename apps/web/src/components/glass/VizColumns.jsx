"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { niceTicks } from "@/lib/vizTicks";

const PLOT_H = 168;
const AXIS_H = 24;
const PAD_T = 14;
const RIGHT = 14;

// a column with a 4px rounded top and a square foot on the baseline
function columnPath(x, y, w, h) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

/**
 * Columns: one value per period, single series in the accent, no legend.
 * Hover (full-band hit targets) and keyboard (one tab stop, arrows move) share one
 * tooltip; a Table toggle shows the same numbers. Never invents data: all-zero
 * shows the empty state instead of an empty axis.
 */
export default function VizColumns({ title, subtitle, labels, long, values, fmt, axisFmt, summary, tableHead, empty }) {
  const boxRef = useRef(null);
  const [w, setW] = useState(0);
  const [active, setActive] = useState(-1);
  const [table, setTable] = useState(false);
  const hasData = values.some((v) => v > 0);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => {
      const next = Math.max(240, Math.round(el.clientWidth));
      setW((prev) => (prev === next ? prev : next));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [table, hasData]);

  const geo = useMemo(() => {
    if (!w) return null;
    const ticks = niceTicks(Math.max(...values, 0));
    const tickLabels = ticks.map((t) => (axisFmt || fmt)(t));
    const left = Math.max(32, Math.max(...tickLabels.map((s) => s.length)) * 6.6 + 12);
    const plotW = w - left - RIGHT;
    const top = ticks[ticks.length - 1];
    const y = (v) => PAD_T + PLOT_H - (v / top) * PLOT_H;
    const n = values.length;
    const band = plotW / n;
    const bw = Math.max(3, Math.min(24, band - 4));
    const xs = values.map((_, i) => left + band * i + band / 2);
    const every = Math.ceil(n / Math.max(2, Math.floor((xs[n - 1] - xs[0]) / 56 + 1)));
    return { ticks, tickLabels, left, plotW, y, band, bw, xs, every };
  }, [w, values, fmt, axisFmt]);

  const onKeyDown = (e) => {
    const n = values.length;
    let i = active;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") i = Math.min(n - 1, i + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") i = Math.max(0, i < 0 ? n - 1 : i - 1);
    else if (e.key === "Home") i = 0;
    else if (e.key === "End") i = n - 1;
    else return;
    e.preventDefault();
    setActive(i);
  };

  const H = PAD_T + PLOT_H + AXIS_H;
  let tip = null;
  if (geo && active >= 0) {
    const tw = 140;
    const x = geo.xs[active];
    const top = Math.min(geo.y(values[active]), PAD_T + PLOT_H - 4);
    tip = { left: Math.max(4, Math.min(w - tw - 4, x - tw / 2)), top: Math.max(-6, top - 56) };
  }

  return (
    <figure className="db-card db-viz-card">
      <div className="db-viz-head">
        <h3>{title}</h3>
        {hasData && (
          <button type="button" className="db-viz-toggle" aria-pressed={table} onClick={() => setTable((t) => !t)}>
            {table ? "Chart" : "Table"}
          </button>
        )}
      </div>
      {subtitle ? <p className="db-viz-sub">{subtitle}</p> : null}
      {!hasData ? (
        <div className="db-viz-empty">{empty}</div>
      ) : table ? (
        <table className="db-viz-table">
          <thead><tr>{tableHead.map((h) => <th key={h}>{h}</th>)}</tr></thead>
          <tbody>
            {values.map((v, i) => <tr key={long[i]}><td>{long[i]}</td><td>{fmt(v)}</td></tr>)}
          </tbody>
        </table>
      ) : (
        <div className="db-viz-plot" ref={boxRef}>
          {geo && (
            <svg
              className={`db-viz ${active >= 0 ? "hovering" : ""}`}
              width={w}
              height={H}
              viewBox={`0 0 ${w} ${H}`}
              role="img"
              aria-label={summary}
              tabIndex={0}
              onKeyDown={onKeyDown}
              onFocus={() => setActive(values.length - 1)}
              onBlur={() => setActive(-1)}
            >
              <g className="grid">
                {geo.ticks.map((t, i) => (
                  <g key={t}>
                    <line x1={geo.left} x2={w - RIGHT} y1={geo.y(t)} y2={geo.y(t)} />
                    <text className="axis" x={geo.left - 8} y={geo.y(t) + 4} textAnchor="end">{geo.tickLabels[i]}</text>
                  </g>
                ))}
              </g>
              {values.map((v, i) => (
                <path
                  key={long[i]}
                  className={`col ${i === active ? "on" : ""}`}
                  d={columnPath(geo.xs[i] - geo.bw / 2, geo.y(v), geo.bw, PAD_T + PLOT_H - geo.y(v))}
                />
              ))}
              <line className="base" x1={geo.left} x2={w - RIGHT} y1={PAD_T + PLOT_H} y2={PAD_T + PLOT_H} />
              {labels.map((l, i) =>
                (labels.length - 1 - i) % geo.every ? null : (
                  <text key={long[i]} className="axis" x={geo.xs[i]} y={PAD_T + PLOT_H + 17} textAnchor="middle">{l}</text>
                ),
              )}
              {values.map((_, i) => (
                <rect
                  key={long[i]}
                  className="hit"
                  x={geo.left + geo.band * i}
                  y={PAD_T}
                  width={geo.band}
                  height={PLOT_H}
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(-1)}
                />
              ))}
            </svg>
          )}
          {tip && (
            <div className="db-viz-tip" style={{ left: tip.left, top: tip.top, minWidth: 0 }}>
              <strong>{fmt(values[active])}</strong>
              <span>{long[active]}</span>
            </div>
          )}
        </div>
      )}
    </figure>
  );
}
