import type { Vec2 } from "./types";

export const TAU = Math.PI * 2;
export const DEG2RAD = Math.PI / 180;

export const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOutCubic = (t: number): number => {
  const u = clamp(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};
export const easeGesture = (t: number): number => {
  // Smooth, weighted two-finger tablet pan/pinch curve
  const u = clamp(t);
  return u < 0.5 ? 2 * u * u * (2 - u) : 1 - 2 * Math.pow(1 - u, 2) * (1 + u) * 0.5 + 0 * u;
};
export const easeQuartInOut = (t: number): number => {
  const u = clamp(t);
  return u < 0.5 ? 8 * u * u * u * u : 1 - Math.pow(-2 * u + 2, 4) / 2;
};
export const easeOutExpo = (t: number): number => {
  const u = clamp(t);
  return u === 1 ? 1 : 1 - Math.pow(2, -8 * u);
};

export const mulberry32 = (seed: number): (() => number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const hash2 = (x: number, y: number): number => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export const valueNoise2D = (x: number, y: number): number => {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

export const noise1D = (s: number, seed: number): number => valueNoise2D(s, seed * 17.31);

export const catmullRomSpline = (pts: Vec2[], step = 3): Vec2[] => {
  if (pts.length < 3) return resamplePolyline(pts, step);
  const out: Vec2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const dist = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const segs = Math.max(2, Math.ceil(dist / step));
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push([x, y]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
};

export const resamplePolyline = (pts: Vec2[], step: number): Vec2[] => {
  if (pts.length <= 1) return pts.slice();
  const out: Vec2[] = [pts[0]];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const seg = Math.hypot(x1 - x0, y1 - y0);
    if (seg < 1e-6) continue;
    let d = step - carry;
    while (d <= seg) {
      const t = d / seg;
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
      d += step;
    }
    carry = seg - (d - step);
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last[0] - tail[0], last[1] - tail[1]) > 0.25) {
    out.push(last);
  }
  return out;
};

export const polylineLength = (pts: Vec2[]): number => {
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  return s;
};

export const pointAlongPolyline = (pts: Vec2[], frac: number): Vec2 => {
  if (pts.length === 0) return [0, 0];
  if (pts.length === 1) return pts[0];
  const u = clamp(frac);
  const total = polylineLength(pts);
  if (total < 1e-6) return pts[0];
  let target = u * total;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (target <= seg || i === pts.length - 1) {
      const t = seg > 1e-6 ? clamp(target / seg) : 0;
      return [lerp(pts[i - 1][0], pts[i][0], t), lerp(pts[i - 1][1], pts[i][1], t)];
    }
    target -= seg;
  }
  return pts[pts.length - 1];
};

export const roughenPolygon = (poly: Vec2[], amp = 1.6, seed = 11): Vec2[] => {
  const n = poly.length;
  if (n < 3 || amp <= 0) return poly;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = poly[(i - 1 + n) % n];
    const curr = poly[i];
    const next = poly[(i + 1) % n];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const offset = (noise1D(i * 0.42, seed) - 0.5) * 2 * amp;
    out.push([curr[0] + nx * offset, curr[1] + ny * offset]);
  }
  return out;
};

export const wobblePolyline = (pts: Vec2[], amp = 1.1, seed = 7): Vec2[] => {
  if (pts.length < 3 || amp <= 0) return pts;
  const out: Vec2[] = [pts[0]];
  let dist = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const tx = pts[i + 1][0] - pts[i - 1][0];
    const ty = pts[i + 1][1] - pts[i - 1][1];
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const w = (noise1D(dist * 0.032, seed) - 0.5) * 2 * amp;
    out.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
  }
  out.push(pts[pts.length - 1]);
  return out;
};

export const bboxOf = (pts: Vec2[]): [number, number, number, number] => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
};

export const rotatePoints = (pts: Vec2[], cx: number, cy: number, rad: number): Vec2[] => {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};

export const translatePoints = (pts: Vec2[], dx: number, dy: number): Vec2[] =>
  pts.map(([x, y]) => [x + dx, y + dy]);

export const tracePolygon = (
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  scale = 1,
  ox = 0,
  oy = 0,
  close = true
): void => {
  if (pts.length === 0) return;
  ctx.moveTo((pts[0][0] - ox) * scale, (pts[0][1] - oy) * scale);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo((pts[i][0] - ox) * scale, (pts[i][1] - oy) * scale);
  }
  if (close) ctx.closePath();
};

export const parseHex = (hex: string): [number, number, number] => {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
};

