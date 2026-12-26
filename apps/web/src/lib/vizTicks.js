// Axis ticks for the dashboard charts: 0, then 3-5 clean steps (1, 2, 2.5, 5 x 10^n)
// up to at least max. Charts always start at 0 so bar heights stay honest.
export function niceTicks(max) {
  if (!(max > 0)) return [0, 1];
  const raw = max / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => st >= raw);
  const out = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(+v.toFixed(10));
  return out;
}
