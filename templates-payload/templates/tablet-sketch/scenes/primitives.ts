import { DEG2RAD, TAU } from "../math";
import type { DrawOp, PencilLayer, Vec2 } from "../types";

export const ellipsePoints = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rotDeg = 0,
  n = 56,
  startRad = 0,
  endRad = TAU
): Vec2[] => {
  const rad = rotDeg * DEG2RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const pts: Vec2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = startRad + ((endRad - startRad) * i) / n;
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    pts.push([cx + lx * c - ly * s, cy + lx * s + ly * c]);
  }
  return pts;
};

export const rectPoints = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** Organic pointed botanical leaf (broadleaf) polygon + midrib + side veins */
export const broadleafGeometry = (
  bx: number,
  by: number,
  angleDeg: number,
  length: number,
  width: number,
  bend = 0
): { outline: Vec2[]; midrib: Vec2[]; veins: Vec2[][] } => {
  const rad = angleDeg * DEG2RAD;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const toW = (u: number, v: number): Vec2 => {
    const b = Math.sin(u * Math.PI) * bend;
    const lx = u * length;
    const ly = v + b;
    return [bx + lx * cos - ly * sin, by + lx * sin + ly * cos];
  };

  const steps = 20;
  const upper: Vec2[] = [];
  const lower: Vec2[] = [];
  const midrib: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    // Plump oval tapering sharply to a point
    const halfW = Math.sin(Math.pow(u, 0.72) * Math.PI) * width * 0.5;
    upper.push(toW(u, -halfW));
    lower.push(toW(u, halfW));
    midrib.push(toW(u, 0));
  }
  const outline = [...upper, ...lower.reverse().slice(1)];

  const veins: Vec2[][] = [];
  for (const u of [0.22, 0.38, 0.54, 0.7]) {
    const uMid = Math.min(0.92, u + 0.07);
    const uEnd = Math.min(0.94, u + 0.12);
    const hwEnd = Math.sin(Math.pow(uEnd, 0.72) * Math.PI) * width * 0.5 * 0.78;
    const hwMid = Math.sin(Math.pow(uMid, 0.72) * Math.PI) * width * 0.5 * 0.48;
    veins.push([toW(u, 0), toW(uMid, -hwMid), toW(uEnd, -hwEnd)]);
    veins.push([toW(u, 0), toW(uMid, hwMid), toW(uEnd, hwEnd)]);
  }
  return { outline, midrib, veins };
};

/** 5-lobed graceful maple leaf outline + stem + 5 primary veins */
export const mapleLeafGeometry = (
  cx: number,
  cy: number,
  scale: number,
  rotDeg = 0
): { outline: Vec2[]; stem: Vec2[]; veins: Vec2[][] } => {
  // Hand-crafted normalized maple leaf silhouette centered near petiole junction
  const raw: Vec2[] = [
    [0, 32],
    [-16, 40],
    [-58, 52],
    [-44, 24],
    [-68, 12],
    [-40, 2],
    [-92, -26],
    [-56, -34],
    [-70, -56],
    [-34, -44],
    [-32, -88],
    [-14, -68],
    [0, -112], // top tip
    [14, -68],
    [32, -88],
    [34, -44],
    [70, -56],
    [56, -34],
    [92, -26],
    [40, 2],
    [68, 12],
    [44, 24],
    [58, 52],
    [16, 40],
    [0, 32],
  ];

  const rad = rotDeg * DEG2RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const xform = ([x, y]: Vec2): Vec2 => [
    cx + (x * c - y * s) * scale,
    cy + (x * s + y * c) * scale,
  ];

  const outline = raw.map(xform);
  const stem: Vec2[] = [
    [0, 32],
    [-4, 58],
    [-12, 86],
    [-16, 108],
  ].map((p) => xform(p as Vec2));

  const veins: Vec2[][] = [
    [[0, 28], [0, -32], [0, -96]],
    [[0, 26], [-28, -2], [-76, -22]],
    [[0, 26], [28, -2], [76, -22]],
    [[0, 28], [-22, 34], [-46, 44]],
    [[0, 28], [22, 34], [46, 44]],
  ].map((v) => v.map((p) => xform(p as Vec2)));

  return { outline, stem, veins };
};

/** Hand-drawn slightly overlapping circle stroke */
export const sketchedCircleOp = (
  cx: number,
  cy: number,
  r: number,
  t0: number,
  dur: number,
  opts: {
    layer?: PencilLayer;
    width?: number;
    wobble?: number;
    startDeg?: number;
    overlapDeg?: number;
    seed?: number;
    noStylus?: boolean;
  } = {}
): DrawOp => {
  const start = (opts.startDeg ?? -110) * DEG2RAD;
  const end = start + TAU + (opts.overlapDeg ?? 18) * DEG2RAD;
  return {
    kind: "stroke",
    points: ellipsePoints(cx, cy, r, r, 0, 56, start, end),
    t0,
    dur,
    layer: opts.layer ?? "graphite",
    width: opts.width ?? 2.8,
    wobble: opts.wobble ?? 1.2,
    taperIn: 0.06,
    taperOut: 0.1,
    smooth: false,
    seed: opts.seed,
    noStylus: opts.noStylus,
  };
};

/** Curved sketched arrow with two-stroke open head */
export const sketchedArrowOps = (
  points: Vec2[],
  t0: number,
  dur: number,
  opts: {
    layer?: PencilLayer;
    width?: number;
    headSize?: number;
    seed?: number;
  } = {}
): DrawOp[] => {
  const layer = opts.layer ?? "accent";
  const width = opts.width ?? 3.1;
  const hs = opts.headSize ?? 16;
  const n = points.length;
  const tip = points[n - 1];
  const prev = points[Math.max(0, n - 2)];
  const ang = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
  const left: Vec2 = [tip[0] - Math.cos(ang - 0.52) * hs, tip[1] - Math.sin(ang - 0.52) * hs];
  const right: Vec2 = [tip[0] - Math.cos(ang + 0.52) * hs, tip[1] - Math.sin(ang + 0.52) * hs];

  return [
    {
      kind: "stroke",
      points,
      t0,
      dur: dur * 0.72,
      layer,
      width,
      wobble: 0.9,
      seed: opts.seed,
    },
    {
      kind: "stroke",
      points: [left, tip, right],
      t0: t0 + dur * 0.68,
      dur: dur * 0.32,
      layer,
      width: width * 0.95,
      wobble: 0.4,
      smooth: false,
      seed: (opts.seed ?? 1) + 7,
    },
  ];
};

/** Hand-drawn horizontal colour swatch strip (for state changes / charts) */
export const swatchStripOps = (
  items: Array<{ color: string; label: string; sublabel?: string; stop?: number }>,
  startX: number,
  y: number,
  boxSize: number,
  gap: number,
  t0: number,
  durPerItem: number,
  seedBase = 300
): DrawOp[] => {
  const ops: DrawOp[] = [];
  items.forEach((item, i) => {
    const x = startX + i * (boxSize + gap);
    const it0 = t0 + i * durPerItem;
    const poly = rectPoints(x, y, boxSize, boxSize);
    const closed = [...poly, poly[0]];
    // Line first
    ops.push({
      kind: "stroke",
      points: closed,
      t0: it0,
      dur: durPerItem * 0.42,
      layer: "graphite",
      width: 2.5,
      wobble: 1.0,
      smooth: false,
      seed: seedBase + i * 11,
    });
    // Off-register colour block second
    ops.push({
      kind: "blob",
      polygon: poly,
      color: item.color,
      t0: it0 + durPerItem * 0.32,
      dur: durPerItem * 0.45,
      dx: 6,
      dy: 6,
      roughness: 1.4,
      angleDeg: -35,
      spacing: 11,
      stop: item.stop ?? 1,
      seed: seedBase + i * 11 + 3,
    });
    // Label beneath
    ops.push({
      kind: "text",
      text: item.label,
      x: x + boxSize / 2,
      y: y + boxSize + 34,
      size: 25,
      role: "note",
      align: "center",
      t0: it0 + durPerItem * 0.62,
      dur: durPerItem * 0.32,
    });
    if (item.sublabel) {
      ops.push({
        kind: "text",
        text: item.sublabel,
        x: x + boxSize / 2,
        y: y + boxSize + 60,
        size: 24,
        role: "hand",
        layer: "light",
        align: "center",
        t0: it0 + durPerItem * 0.72,
        dur: durPerItem * 0.25,
        noStylus: true,
      });
    }
  });
  return ops;
};

/** Small sketched sun with burst rays */
export const sunIconOps = (
  cx: number,
  cy: number,
  r: number,
  color: string,
  t0: number,
  dur: number,
  rayCount = 8,
  seed = 700
): DrawOp[] => {
  const ops: DrawOp[] = [
    sketchedCircleOp(cx, cy, r, t0, dur * 0.4, { width: 2.6, seed }),
    {
      kind: "blob",
      polygon: ellipsePoints(cx, cy, r * 0.96, r * 0.96, 0, 32),
      color,
      t0: t0 + dur * 0.3,
      dur: dur * 0.35,
      dx: 4,
      dy: 5,
      spacing: 9,
      seed: seed + 1,
    },
  ];
  for (let i = 0; i < rayCount; i++) {
    const a = (i / rayCount) * TAU - Math.PI / 2;
    const r0 = r + 10;
    const r1 = r + (i % 2 === 0 ? 28 : 20);
    ops.push({
      kind: "stroke",
      points: [
        [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0],
        [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1],
      ],
      t0: t0 + dur * 0.55 + (i / rayCount) * dur * 0.35,
      dur: dur * 0.14,
      layer: "accent",
      width: 2.6,
      wobble: 0.45,
      smooth: false,
      seed: seed + 10 + i,
      noStylus: i > 0,
    });
  }
  return ops;
};

/** Wavy heat/cool/energy lines */
export const wavyLinePoints = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  waves = 2.5,
  amp = 7,
  steps = 28
): Vec2[] => {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const pts: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const off = Math.sin(u * waves * TAU) * amp * Math.sin(u * Math.PI);
    pts.push([x0 + dx * u + nx * off, y0 + dy * u + ny * off]);
  }
  return pts;
};
