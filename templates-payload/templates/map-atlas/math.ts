import type { CameraKeyframe, EvaluatedCamera, LonLat } from "./types";

export const EARTH_RADIUS_KM = 6371.0;
export const DEG2RAD = Math.PI / 180;
export const RAD2DEG = 180 / Math.PI;
export const KM_PER_DEG_LAT = DEG2RAD * EARTH_RADIUS_KM;

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const smoothstep = (e0: number, e1: number, x: number): number => {
  if (Math.abs(e1 - e0) < 1e-9) return x >= e1 ? 1 : 0;
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easeOutCubic = (t: number): number => {
  const c = clamp(t, 0, 1);
  return 1 - (1 - c) ** 3;
};

export const easeInOutCubic = (t: number): number => {
  const c = clamp(t, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
};

/** Deterministic mulberry32 PRNG */
export const createRng = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Local tangent-plane / equirectangular-km conversion centered at (refLon, refLat).
 * Three.js world axes: +X = East, +Y = Up (elevation), +Z = South (so -Z = North).
 */
export const lonLatToLocalKm = (
  lon: number,
  lat: number,
  refLon: number,
  refLat: number
): [number, number] => {
  const kmPerDegLon = KM_PER_DEG_LAT * Math.cos(refLat * DEG2RAD);
  const x = (lon - refLon) * kmPerDegLon;
  const z = -(lat - refLat) * KM_PER_DEG_LAT;
  return [x, z];
};

export const localKmToLonLat = (
  x: number,
  z: number,
  refLon: number,
  refLat: number
): LonLat => {
  const kmPerDegLon = KM_PER_DEG_LAT * Math.cos(refLat * DEG2RAD);
  return [refLon + x / kmPerDegLon, refLat - z / KM_PER_DEG_LAT];
};

/**
 * Convert geographic (lon, lat) to 3D Cartesian on a sphere of radius R.
 * Matches Three.js SphereGeometry standard UV mapping (u=0 -> lon=-180, u=0.5 -> lon=0).
 */
export const lonLatToSphere = (
  lon: number,
  lat: number,
  radius: number
): [number, number, number] => {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lon + 180) * DEG2RAD;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
};

/** Unwrap angle array so consecutive bearings take the shortest angular path */
const unwrapAngles = (angles: number[]): number[] => {
  if (angles.length === 0) return [];
  const out = [angles[0]];
  for (let i = 1; i < angles.length; i++) {
    let diff = angles[i] - out[i - 1];
    while (diff > 180) diff -= 360;
    while (diff < -180) diff += 360;
    out.push(out[i - 1] + diff);
  }
  return out;
};

/**
 * Fritsch-Carlson monotone cubic Hermite interpolation (no overshoot on camera tracks).
 */
const evalMonotoneCubic = (xs: number[], ys: number[], x: number): number => {
  const n = xs.length;
  if (n === 0) return 0;
  if (n === 1 || x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];

  // Compute secants
  const d: number[] = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    const h = xs[i + 1] - xs[i];
    d[i] = h > 1e-9 ? (ys[i + 1] - ys[i]) / h : 0;
  }

  // Initial tangents
  const m: number[] = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = 0.5 * (d[i - 1] + d[i]);
    }
  }

  // Enforce monotonicity
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        m[i] = tau * a * d[i];
        m[i + 1] = tau * b * d[i];
      }
    }
  }

  // Locate segment
  let idx = 0;
  while (idx < n - 2 && x > xs[idx + 1]) idx++;
  const h = xs[idx + 1] - xs[idx];
  if (h < 1e-9) return ys[idx];
  const s = (x - xs[idx]) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * ys[idx] +
    (s3 - 2 * s2 + s) * h * m[idx] +
    (-2 * s3 + 3 * s2) * ys[idx + 1] +
    (s3 - s2) * h * m[idx + 1]
  );
};

/**
 * Evaluate continuous camera state from keyframes at time t (seconds).
 * Supports hardCut segments, log-space distKm interpolation, and gentle living drift.
 */
export const evaluateCamera = (
  keyframes: CameraKeyframe[],
  t: number,
  dissolveRangeKm: [number, number] = [1900, 3400]
): EvaluatedCamera => {
  if (keyframes.length === 0) {
    return { lon: 101, lat: 3, distKm: 1200, pitchDeg: 45, bearingDeg: 0, fovDeg: 38, globeWeight: 0 };
  }
  if (keyframes.length === 1) {
    const k = keyframes[0];
    return {
      lon: k.lon,
      lat: k.lat,
      distKm: k.distKm,
      pitchDeg: k.pitchDeg,
      bearingDeg: k.bearingDeg,
      fovDeg: k.fovDeg ?? 38,
      globeWeight: k.globeWeight ?? smoothstep(dissolveRangeKm[0], dissolveRangeKm[1], k.distKm),
    };
  }

  // Split keyframes into contiguous segments separated by hardCut
  const segments: CameraKeyframe[][] = [];
  let current: CameraKeyframe[] = [keyframes[0]];
  for (let i = 1; i < keyframes.length; i++) {
    if (keyframes[i].hardCut) {
      segments.push(current);
      current = [keyframes[i]];
    } else {
      current.push(keyframes[i]);
    }
  }
  segments.push(current);

  // Pick active segment
  let seg = segments[0];
  for (let i = 0; i < segments.length; i++) {
    if (t >= segments[i][0].t - 1e-6) {
      seg = segments[i];
    }
  }

  const ts = seg.map((k) => k.t);
  const lons = seg.map((k) => k.lon);
  const lats = seg.map((k) => k.lat);
  const logDists = seg.map((k) => Math.log(Math.max(10, k.distKm)));
  const pitches = seg.map((k) => k.pitchDeg);
  const bearings = unwrapAngles(seg.map((k) => k.bearingDeg));
  const fovs = seg.map((k) => k.fovDeg ?? 38);

  const lon = evalMonotoneCubic(ts, lons, t);
  const lat = evalMonotoneCubic(ts, lats, t);
  const distKm = Math.exp(evalMonotoneCubic(ts, logDists, t));
  const pitchDeg = evalMonotoneCubic(ts, pitches, t);
  const bearingDeg = evalMonotoneCubic(ts, bearings, t);
  const fovDeg = evalMonotoneCubic(ts, fovs, t);

  // Subtle living drift so camera never feels dead
  const driftLon = Math.sin(t * 0.21) * (distKm * 0.000018);
  const driftLat = Math.cos(t * 0.17) * (distKm * 0.000014);
  const driftBearing = Math.sin(t * 0.13) * 0.35;

  // Check if all keyframes in segment define explicit globeWeight
  const hasExplicitGlobe = seg.some((k) => typeof k.globeWeight === "number");
  let globeWeight = smoothstep(dissolveRangeKm[0], dissolveRangeKm[1], distKm);
  if (hasExplicitGlobe) {
    const gws = seg.map(
      (k) => k.globeWeight ?? smoothstep(dissolveRangeKm[0], dissolveRangeKm[1], k.distKm)
    );
    globeWeight = clamp(evalMonotoneCubic(ts, gws, t), 0, 1);
  }

  return {
    lon: lon + driftLon,
    lat: lat + driftLat,
    distKm,
    pitchDeg: clamp(pitchDeg, 8, 89),
    bearingDeg: bearingDeg + driftBearing,
    fovDeg,
    globeWeight,
  };
};

/** Format coordinate nicely (e.g., 01.25°N) */
export const formatCoord = (val: number, pos: string, neg: string): string => {
  const dir = val >= 0 ? pos : neg;
  return `${Math.abs(val).toFixed(2)}°${dir}`;
};

