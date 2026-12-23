/** Smooth value noise, used to draw ivory, wood and cloth. Always the same for the same input. */
function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const wrap = (value: number, period: number) => (period ? ((value % period) + period) % period : value);

/** With a period, the noise repeats, so a texture made from it tiles without a seam. */
export function noise(x: number, y: number, periodX = 0, periodY = 0): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  let u = x - x0;
  let v = y - y0;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const at = (dx: number, dy: number) => hash(wrap(x0 + dx, periodX), wrap(y0 + dy, periodY));
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * u;
  return top + (bottom - top) * v;
}

export function layered(x: number, y: number): number {
  let sum = 0;
  let size = 0.5;
  for (let i = 0; i < 4; i++) {
    sum += size * noise(x, y);
    x = x * 2.03 + 17;
    y = y * 2.03 + 17;
    size /= 2;
  }
  return sum;
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}
