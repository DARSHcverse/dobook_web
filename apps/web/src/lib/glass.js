"use client";

/* DoBook liquid glass (DESIGN.md UI B), as an ES module.
 *  1. GLASS SKINS  One shared WebGL2 renderer draws a refracting glass body under chosen buttons, with a
 *     swell and highlight that follow the pointer. Springs (damping ratio 0.42) animate hover and press,
 *     and requestAnimationFrame runs only while a spring is moving: idle means zero frames.
 *  2. LIVE REFRACTION  In Chromium, a floating bar bends what scrolls beneath it via an SVG displacement map
 *     used as a backdrop filter. Safari and Firefox keep the frosted glass from CSS.
 * Without WebGL2 the buttons keep their flat CSS look. With reduced motion the glass is drawn but never springs.
 * Inspired by Liquid Glass UI (MIT, github.com/bilalgursen/liquid-glass); independent implementation.
 */

const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

let started = false;
let enabled = false;
let chromium = false;
let probe = null;
let gl = null;
let glCanvas = null;
const U = {};
const items = new Map();
let raf = 0;
let last = 0;
let frames = 0;
let resize = null;
let defs = null;
let fid = 0;

function rgba(css, fallback) {
  if (!css) return fallback;
  probe.fillStyle = "#000";
  probe.fillStyle = css.trim();
  const s = probe.fillStyle;
  if (s[0] === "#") return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255, 1];
  const m = s.match(/[\d.]+/g);
  return m ? [m[0] / 255, m[1] / 255, m[2] / 255, m[3] === undefined ? 1 : +m[3]] : fallback;
}
const varOf = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();

const VERT = `#version 300 es
in vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uSize; uniform float uRadius; uniform float uDpr;
uniform vec4 uTint; uniform vec3 uBehind; uniform vec4 uLine;
uniform vec2 uPointer; uniform float uBump; uniform float uPress; uniform float uDark; uniform float uRefract;
out vec4 o;
float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float heightAt(vec2 p) {
  float d = sdBox(p, uSize * 0.5, uRadius);
  float w = min(min(uSize.x, uSize.y) * 0.42, 15.0);
  float t = clamp(-d / w, 0.0, 1.0);
  float h = sqrt(max(1.0 - (1.0 - t) * (1.0 - t), 0.0));
  vec2 dp = p - (uPointer - uSize * 0.5);
  float br = min(uSize.x, uSize.y) * 0.6;
  return h + uBump * 0.45 * exp(-dot(dp, dp) / (br * br));
}
vec3 behind(vec2 q) {
  vec2 g = abs(fract(q / 7.0) - 0.5);
  float line = smoothstep(0.42, 0.5, max(g.x, g.y));
  return mix(uBehind, uLine.rgb, line * uLine.a);
}
void main() {
  vec2 fc = gl_FragCoord.xy / uDpr;
  vec2 p = vec2(fc.x - uSize.x * 0.5, (uSize.y - fc.y) - uSize.y * 0.5);
  float d = sdBox(p, uSize * 0.5, uRadius);
  float alpha = clamp(0.5 - d * uDpr, 0.0, 1.0);
  if (alpha <= 0.0) { o = vec4(0.0); return; }
  float e = 0.75;
  float hx = heightAt(p + vec2(e, 0.0)) - heightAt(p - vec2(e, 0.0));
  float hy = heightAt(p + vec2(0.0, e)) - heightAt(p - vec2(0.0, e));
  float k = min(uSize.x, uSize.y) * 0.32;
  vec3 n = normalize(vec3(-hx * k, -hy * k, 1.0));
  vec2 off = n.xy * uRefract * (1.0 + uPress * 0.6);
  vec3 col = vec3(behind(p + off * 0.9).r, behind(p + off).g, behind(p + off * 1.12).b);
  col = mix(col, uTint.rgb, uTint.a);
  vec2 lp = (uPointer - uSize * 0.5) / max(uSize, vec2(1.0));
  vec3 L = normalize(mix(vec3(-0.35, -0.75, 0.9), vec3(lp.x * 1.6, lp.y * 1.6 - 0.4, 0.9), clamp(uBump, 0.0, 1.0)));
  float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 30.0) * mix(0.16, 0.85, clamp(uBump, 0.0, 1.0));
  float fres = pow(max(1.0 - n.z, 0.0), 1.6);
  float lit = clamp(dot(normalize(n.xy + 1e-4), -normalize(L.xy + 1e-4)) * 0.5 + 0.5, 0.0, 1.0);
  col += vec3(1.0) * spec * mix(0.55, 0.32, uDark);
  col += vec3(1.0) * fres * lit * mix(0.32, 0.16, uDark);
  col *= 1.0 - fres * (1.0 - lit) * mix(0.10, 0.28, uDark);
  float ring = smoothstep(1.2, 0.0, abs(d + 0.7));
  col = mix(col, vec3(1.0), ring * mix(0.42, 0.16, uDark));
  o = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}`;

function initGL() {
  glCanvas = document.createElement("canvas");
  glCanvas.width = glCanvas.height = 8;
  gl = glCanvas.getContext("webgl2", { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, alpha: true });
  if (!gl) return false;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  for (const n of ["uSize", "uRadius", "uDpr", "uTint", "uBehind", "uLine", "uPointer", "uBump", "uPress", "uDark", "uRefract"]) U[n] = gl.getUniformLocation(prog, n);
  glCanvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); disable(); });
  return true;
}

const K = 190;
const C = 2 * 0.42 * Math.sqrt(K);
function spring(s, dt) {
  const a = -K * (s.x - s.to) - C * s.v;
  s.v += a * dt;
  s.x += s.v * dt;
  if (Math.abs(s.x - s.to) < 0.003 && Math.abs(s.v) < 0.01) { s.x = s.to; s.v = 0; return false; }
  return true;
}

function paint(it) {
  const el = it.el;
  const w = el.clientWidth;
  const h = el.clientHeight;
  if (!w || !h) return;
  const dpr = DPR();
  const W = Math.ceil(w * dpr);
  const H = Math.ceil(h * dpr);
  if (glCanvas.width < W || glCanvas.height < H) { glCanvas.width = Math.max(glCanvas.width, W); glCanvas.height = Math.max(glCanvas.height, H); }
  const cs = getComputedStyle(el);
  const root = document.documentElement;
  const tint = rgba(varOf(el, "--lg-tint"), [1, 1, 1, 0.3]);
  const behind = rgba(varOf(el, "--lg-behind") || varOf(root, "--surface"), [1, 1, 1, 1]);
  const line = rgba(varOf(el, "--lg-line"), [0, 0, 0, 0]);
  const radius = Math.min(parseFloat(cs.borderTopLeftRadius) || 12, Math.min(w, h) / 2);
  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(U.uSize, w, h);
  gl.uniform1f(U.uRadius, radius);
  gl.uniform1f(U.uDpr, dpr);
  gl.uniform4f(U.uTint, tint[0], tint[1], tint[2], tint[3]);
  gl.uniform3f(U.uBehind, behind[0], behind[1], behind[2]);
  gl.uniform4f(U.uLine, line[0], line[1], line[2], line[3]);
  gl.uniform2f(U.uPointer, it.px.x, it.py.x);
  gl.uniform1f(U.uBump, it.swell.x);
  gl.uniform1f(U.uPress, it.press.x);
  gl.uniform1f(U.uDark, root.dataset.theme === "dark" ? 1 : 0);
  gl.uniform1f(U.uRefract, Math.min(w, h) * 0.22);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  const skinEl = it.skin;
  if (skinEl.width !== W || skinEl.height !== H) { skinEl.width = W; skinEl.height = H; }
  it.ctx.clearRect(0, 0, W, H);
  it.ctx.drawImage(glCanvas, 0, glCanvas.height - H, W, H, 0, 0, W, H);
  frames++;
  const s = 1 + it.swell.x * 0.045 - it.press.x * 0.06;
  el.style.transform = reduced() || Math.abs(s - 1) < 0.0005 ? "" : `scale(${s.toFixed(4)})`;
}

function tick(t) {
  raf = 0;
  const dt = Math.min(0.033, last ? (t - last) / 1000 : 0.016);
  last = t;
  let busy = false;
  for (const it of items.values()) {
    if (!it.el.isConnected) { items.delete(it.el); continue; }
    let moving = false;
    if (reduced()) { for (const s of [it.swell, it.press, it.px, it.py]) { s.x = s.to; s.v = 0; } }
    else for (const s of [it.swell, it.press, it.px, it.py]) moving = spring(s, dt) || moving;
    if (moving || it.dirty) { paint(it); it.dirty = false; }
    busy = busy || moving;
  }
  if (busy) raf = requestAnimationFrame(tick); else last = 0;
}
function wake() { if (enabled && !raf) raf = requestAnimationFrame(tick); }

/** Draw a glass body under an element. Safe to call repeatedly or before start(). */
export function skin(el) {
  if (!el || typeof window === "undefined") return;
  start();
  if (!enabled || items.has(el)) return;
  const c = document.createElement("canvas");
  c.className = "lg-skin";
  c.setAttribute("aria-hidden", "true");
  el.prepend(c);
  el.classList.add("lg-el");
  const mk = (v) => ({ x: v, v: 0, to: v });
  const it = { el, skin: c, ctx: c.getContext("2d"), swell: mk(0), press: mk(0), px: mk(el.clientWidth * 0.3), py: mk(0), dirty: true };
  items.set(el, it);
  const at = (e) => {
    const r = el.getBoundingClientRect();
    const z = r.width / (el.clientWidth || 1);
    it.px.to = (e.clientX - r.left) / z;
    it.py.to = (e.clientY - r.top) / z;
  };
  el.addEventListener("pointerenter", (e) => { at(e); it.px.x = it.px.to; it.py.x = it.py.to; it.swell.to = 1; wake(); });
  el.addEventListener("pointermove", (e) => { at(e); wake(); });
  el.addEventListener("pointerleave", () => { it.swell.to = 0; it.press.to = 0; it.px.to = el.clientWidth * 0.3; it.py.to = 0; wake(); });
  el.addEventListener("pointerdown", () => { it.press.to = 1; wake(); });
  for (const ev of ["pointerup", "pointercancel"]) el.addEventListener(ev, () => { it.press.to = 0; wake(); });
  el.addEventListener("focus", () => { if (!it.swell.to) { it.swell.to = 0.6; wake(); } });
  el.addEventListener("blur", () => { if (!el.matches(":hover")) { it.swell.to = 0; wake(); } });
  resize.observe(el);
  new MutationObserver(() => { it.dirty = true; wake(); }).observe(el, { attributes: true, attributeFilter: ["class", "aria-pressed", "disabled"] });
  el.addEventListener("transitionend", () => { it.dirty = true; wake(); });
  wake();
}

export function repaintAll() { for (const it of items.values()) it.dirty = true; wake(); }

function disable() {
  enabled = false;
  for (const it of items.values()) { it.skin.remove(); it.el.classList.remove("lg-el"); it.el.style.transform = ""; }
  items.clear();
  document.documentElement.classList.remove("lg");
}

function displacementMap(w, h, r, bevel) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x2 = c.getContext("2d");
  const img = x2.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - w / 2;
      const py = y + 0.5 - h / 2;
      const qx = Math.abs(px) - w / 2 + r;
      const qy = Math.abs(py) - h / 2 + r;
      const dist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const t = Math.min(Math.max(-dist / bevel, 0), 1);
      const strength = Math.pow(1 - t, 2.2);
      let nx = 0;
      let ny = 0;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; nx = Math.sign(px) * qx / l; ny = Math.sign(py) * qy / l; }
      else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
      const i = (y * w + x) * 4;
      d[i] = 128 - nx * strength * 127;
      d[i + 1] = 128 - ny * strength * 127;
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }
  x2.putImageData(img, 0, 0);
  return c.toDataURL();
}

/** Real refraction under a floating bar (Chromium); elsewhere the CSS frosted glass stays. Returns a cleanup. */
export function liquid(el, depth = 28) {
  if (!el || typeof window === "undefined") return () => {};
  start();
  if (!chromium || el.classList.contains("lg-live")) return () => {};
  const svgNS = "http://www.w3.org/2000/svg";
  if (!defs) {
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    defs = document.createElementNS(svgNS, "defs");
    svg.append(defs);
    document.body.append(svg);
  }
  const id = `lg-refract-${++fid}`;
  const f = document.createElementNS(svgNS, "filter");
  f.setAttribute("id", id);
  f.setAttribute("color-interpolation-filters", "sRGB");
  const img = document.createElementNS(svgNS, "feImage");
  img.setAttribute("result", "map");
  img.setAttribute("preserveAspectRatio", "none");
  const disp = document.createElementNS(svgNS, "feDisplacementMap");
  disp.setAttribute("in", "SourceGraphic");
  disp.setAttribute("in2", "map");
  disp.setAttribute("xChannelSelector", "R");
  disp.setAttribute("yChannelSelector", "G");
  disp.setAttribute("scale", String(depth));
  f.append(img, disp);
  defs.append(f);
  let key = "";
  const update = () => {
    const w = Math.round(el.clientWidth);
    const h = Math.round(el.clientHeight);
    if (!w || !h || `${w}x${h}` === key) return;
    key = `${w}x${h}`;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, Math.min(w, h) / 2);
    const s = Math.min(1, 640 / Math.max(w, h));
    img.setAttribute("href", displacementMap(Math.max(8, Math.round(w * s)), Math.max(8, Math.round(h * s)), r * s, Math.max(10, Math.min(w, h) * 0.45) * s));
    for (const a of ["x", "y"]) { img.setAttribute(a, "0"); f.setAttribute(a, "0"); }
    img.setAttribute("width", w);
    img.setAttribute("height", h);
    f.setAttribute("filterUnits", "userSpaceOnUse");
    f.setAttribute("primitiveUnits", "userSpaceOnUse");
    f.setAttribute("width", w);
    f.setAttribute("height", h);
  };
  const ro = new ResizeObserver(update);
  ro.observe(el);
  update();
  el.style.setProperty("--lg-backdrop", `url(#${id})`);
  el.classList.add("lg-live");
  return () => {
    ro.disconnect();
    f.remove();
    el.classList.remove("lg-live");
    el.style.removeProperty("--lg-backdrop");
  };
}

export function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  probe = document.createElement("canvas").getContext("2d");
  chromium = !!(navigator.userAgentData && navigator.userAgentData.brands && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
  resize = new ResizeObserver((es) => { for (const e of es) { const it = items.get(e.target); if (it) it.dirty = true; } wake(); });
  try { enabled = initGL(); } catch (e) { enabled = false; console.warn("DoBook glass: WebGL2 unavailable, using the flat look.", e); }
  const root = document.documentElement;
  if (enabled) root.classList.add("lg");
  if (chromium) root.classList.add("lg-chromium");
  new MutationObserver(repaintAll).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  window.DoBookGlass = { stats: () => ({ enabled, chromium, items: items.size, frames, running: !!raf }) };
}
