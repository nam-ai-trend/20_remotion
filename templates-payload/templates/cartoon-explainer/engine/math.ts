import type { Vec2 } from "../types";

export const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Dual-cadence timing helper:
 * Puppets animate "on twos" (12 poses/sec at 24fps) for authentic cut-paper stop-motion,
 * while camera and shadows animate "on ones" (every frame, 24fps).
 */
export const quantizeTwos = (tSec: number, poseFps = 12): number => {
  return Math.floor(tSec * poseFps) / poseFps;
};

/** Smooth S-curve */
export const easeInOutCubic = (u: number): number => {
  const t = clamp(u);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};

/** Fast whip-pan curve across comic gutters */
export const easeWhip = (u: number): number => {
  const t = clamp(u);
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
};

/**
 * Spring overshoot curve (never flat/linear ease for puppets or paper slaps).
 * Overshoots by ~12% then settles cleanly to 1.0.
 */
export const springOvershoot = (u: number, damping = 5.5, freq = 11.5): number => {
  const t = clamp(u);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.exp(-damping * t) * Math.cos(freq * t);
};

/** Quick back-out bounce for tags, stamps, and speech bubbles */
export const easeOutBack = (u: number, overshoot = 1.70158): number => {
  const t = clamp(u);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + overshoot * Math.pow(t - 1, 2);
};

/** Deterministic mulberry32 PRNG for reproducible paper grain, fibres, and scraps */
export const createRng = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/**
 * Two-bone analytical Inverse Kinematics (IK) solver for jointed paper puppet arms.
 * Returns elbow and clamped wrist positions so forearms never detach from brass split pins.
 */
export const solveTwoBoneIK = (
  shoulder: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDir: 1 | -1
): { elbow: Vec2; wrist: Vec2 } => {
  const dx = target.x - shoulder.x;
  const dy = target.y - shoulder.y;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.001, len1 + len2 - 0.5);
  const minReach = Math.abs(len1 - len2) + 0.5;
  const dist = clamp(rawDist, minReach, maxReach);

  const baseAngle = Math.atan2(dy, dx);
  const cosAngle1 = clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1
  );
  const angle1 = baseAngle + bendDir * Math.acos(cosAngle1);

  const elbow: Vec2 = {
    x: shoulder.x + Math.cos(angle1) * len1,
    y: shoulder.y + Math.sin(angle1) * len1,
  };

  const wrist: Vec2 =
    rawDist > maxReach
      ? {
          x: shoulder.x + (dx / rawDist) * maxReach,
          y: shoulder.y + (dy / rawDist) * maxReach,
        }
      : { x: target.x, y: target.y };

  return { elbow, wrist };
};

export const polygonCentroid = (pts: Vec2[]): Vec2 => {
  if (pts.length === 0) return { x: 0.5, y: 0.5 };
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / pts.length, y: sy / pts.length };
};
