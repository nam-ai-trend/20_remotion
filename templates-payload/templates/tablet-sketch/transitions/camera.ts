import { DEG2RAD, easeInOutCubic, easeOutCubic, easeQuartInOut, lerp } from "../math";
import type { CameraKeyframe, Vec2 } from "../types";

export interface CameraState {
  x: number;
  y: number;
  z: number;
  rad: number;
}

export const evaluateCamera = (keys: CameraKeyframe[], t: number): CameraState => {
  if (keys.length === 0) return { x: 960, y: 540, z: 1, rad: 0 };
  if (t <= keys[0].t) {
    const k = keys[0];
    return { x: k.x, y: k.y, z: k.z, rad: (k.deg ?? 0) * DEG2RAD };
  }
  const last = keys[keys.length - 1];
  if (t >= last.t) {
    return { x: last.x, y: last.y, z: last.z, rad: (last.deg ?? 0) * DEG2RAD };
  }

  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      if (b.ease === "cut" || b.t <= a.t) {
        return { x: a.x, y: a.y, z: a.z, rad: (a.deg ?? 0) * DEG2RAD };
      }
      const raw = (t - a.t) / (b.t - a.t);
      let u = raw;
      switch (b.ease ?? "gesture") {
        case "gesture":
          u = easeQuartInOut(raw);
          break;
        case "push":
          u = easeOutCubic(raw);
          break;
        case "pull":
          u = easeInOutCubic(raw);
          break;
        case "linear":
          u = raw;
          break;
      }
      // Log-space zoom feels far more natural for two-finger pinch gestures
      const z = Math.exp(lerp(Math.log(Math.max(0.1, a.z)), Math.log(Math.max(0.1, b.z)), u));
      return {
        x: lerp(a.x, b.x, u),
        y: lerp(a.y, b.y, u),
        z,
        rad: lerp(a.deg ?? 0, b.deg ?? 0, u) * DEG2RAD,
      };
    }
  }

  return { x: last.x, y: last.y, z: last.z, rad: (last.deg ?? 0) * DEG2RAD };
};

export const worldToScreen = (
  cam: CameraState,
  wx: number,
  wy: number,
  viewW = 1920,
  viewH = 1080
): Vec2 => {
  const dx = (wx - cam.x) * cam.z;
  const dy = (wy - cam.y) * cam.z;
  const c = Math.cos(cam.rad);
  const s = Math.sin(cam.rad);
  return [viewW / 2 + dx * c - dy * s, viewH / 2 + dx * s + dy * c];
};

