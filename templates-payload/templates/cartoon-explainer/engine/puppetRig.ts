import { COMIC_PALETTE } from "../theme";
import type {
  MotionEasing,
  PuppetActionKeyframe,
  PuppetActorSpec,
  PuppetExpression,
  PuppetPoseKeyframe,
  Vec2,
} from "../types";
import { clamp, easeInOutCubic, lerp, solveTwoBoneIK, springOvershoot } from "./math";

const applyEasing = (u: number, easing?: MotionEasing): number => {
  const c = clamp(u);
  if (easing === "linear") return c;
  if (easing === "spring") return springOvershoot(c, 5.5, 11);
  if (easing === "snap") return c < 0.2 ? 0 : Math.min(1, Math.pow((c - 0.2) / 0.8, 0.35));
  return easeInOutCubic(c);
};

export type BackArmPose = "waist" | "hip" | "cross" | "raise" | "spread" | "march";
export type FrontArmPose = "idle" | "hip" | "cross" | "point" | "raise" | "spread" | "bow" | "march";

export interface EvaluatedPuppetState {
  pos: Vec2;
  squatY: number;
  bodyLean: number;
  headAngle: number;
  headPopScale: number;
  expression: PuppetExpression;
  hatOffset: Vec2;
  hatAngle: number;
  leftLegAngle: number;
  rightLegAngle: number;
  ikTarget: Vec2 | null;
  backIkTarget: Vec2 | null;
  backArmPose: BackArmPose;
  frontArmPose: FrontArmPose;
  armSwingPhase: number;
  smearArc: boolean;
  steamProgress: number; // >0 draws 2 paper clouds of steam
  carryPatchColor?: string;
  bodyFallAngle: number;
}

/**
 * Evaluate puppet pose using quantized 12fps ("on twos") time for authentic stop-motion feel.
 */
export const evaluatePuppetState = (
  actor: PuppetActorSpec,
  actions: PuppetActionKeyframe[] | undefined,
  tTwos: number,
  panelW: number,
  panelH: number,
  poseKeyframes?: PuppetPoseKeyframe[]
): EvaluatedPuppetState => {
  // Subtle alive 12fps idle breathing & head bob so actors never look frozen
  const breath = Math.sin(tTwos * 2.6 + actor.homePos.x * 9.0);
  const state: EvaluatedPuppetState = {
    pos: { x: actor.homePos.x * panelW, y: actor.homePos.y * panelH },
    squatY: breath * 2.2,
    bodyLean: Math.sin(tTwos * 1.4 + actor.homePos.x * 5.0) * 0.018,
    headAngle: Math.sin(tTwos * 2.2 + actor.homePos.y * 7.0) * 0.042,
    headPopScale: 1,
    expression: "neutral",
    hatOffset: { x: 0, y: 0 },
    hatAngle: 0,
    leftLegAngle: 0,
    rightLegAngle: 0,
    ikTarget: null,
    backIkTarget: null,
    backArmPose: "waist",
    frontArmPose: "idle",
    armSwingPhase: tTwos,
    smearArc: false,
    steamProgress: 0,
    carryPatchColor: undefined,
    bodyFallAngle: 0,
  };

  // Freeform storyboard-authored pose keyframes take priority when provided
  if (poseKeyframes && poseKeyframes.length > 0) {
    const sorted = [...poseKeyframes].sort((a, b) => a.t - b.t);
    const applySingle = (kf: PuppetPoseKeyframe, prevExpr?: PuppetExpression) => {
      if (kf.pos) state.pos = { x: kf.pos.x * panelW, y: kf.pos.y * panelH };
      if (kf.bodyLean !== undefined) state.bodyLean = kf.bodyLean;
      if (kf.headAngle !== undefined) state.headAngle = kf.headAngle;
      if (kf.squatY !== undefined) state.squatY = kf.squatY;
      if (kf.leftLegAngle !== undefined) state.leftLegAngle = kf.leftLegAngle;
      if (kf.rightLegAngle !== undefined) state.rightLegAngle = kf.rightLegAngle;
      if (kf.frontHand) state.ikTarget = { x: kf.frontHand.x * panelW, y: kf.frontHand.y * panelH };
      if (kf.backHand) state.backIkTarget = { x: kf.backHand.x * panelW, y: kf.backHand.y * panelH };
      if (kf.hatOffset) state.hatOffset = { ...kf.hatOffset };
      if (kf.hatAngle !== undefined) state.hatAngle = kf.hatAngle;
      if (kf.bodyFallAngle !== undefined) state.bodyFallAngle = kf.bodyFallAngle;
      if (kf.carryPatchColor !== undefined) state.carryPatchColor = kf.carryPatchColor;
      if (kf.expression) {
        state.expression = kf.expression;
        if (prevExpr && kf.expression !== prevExpr && Math.abs(tTwos - kf.t) < 0.18) {
          state.headPopScale = 1.09;
        }
      }
    };

    if (tTwos <= sorted[0].t) {
      applySingle(sorted[0]);
    } else if (tTwos >= sorted[sorted.length - 1].t) {
      applySingle(sorted[sorted.length - 1]);
    } else {
      for (let i = 0; i < sorted.length - 1; i++) {
        const a = sorted[i];
        const b = sorted[i + 1];
        if (tTwos >= a.t && tTwos <= b.t) {
          const rawU = clamp((tTwos - a.t) / Math.max(0.001, b.t - a.t));
          const u = applyEasing(rawU, b.easing ?? "smooth");
          const aPos = a.pos ? { x: a.pos.x * panelW, y: a.pos.y * panelH } : state.pos;
          const bPos = b.pos ? { x: b.pos.x * panelW, y: b.pos.y * panelH } : aPos;
          state.pos = { x: lerp(aPos.x, bPos.x, u), y: lerp(aPos.y, bPos.y, u) };
          state.bodyLean = lerp(a.bodyLean ?? 0, b.bodyLean ?? a.bodyLean ?? 0, u);
          state.headAngle = lerp(a.headAngle ?? 0, b.headAngle ?? a.headAngle ?? 0, u);
          state.squatY = lerp(a.squatY ?? 0, b.squatY ?? a.squatY ?? 0, u);
          state.leftLegAngle = lerp(a.leftLegAngle ?? 0, b.leftLegAngle ?? a.leftLegAngle ?? 0, u);
          state.rightLegAngle = lerp(a.rightLegAngle ?? 0, b.rightLegAngle ?? a.rightLegAngle ?? 0, u);
          state.hatOffset = {
            x: lerp(a.hatOffset?.x ?? 0, b.hatOffset?.x ?? a.hatOffset?.x ?? 0, u),
            y: lerp(a.hatOffset?.y ?? 0, b.hatOffset?.y ?? a.hatOffset?.y ?? 0, u),
          };
          state.hatAngle = lerp(a.hatAngle ?? 0, b.hatAngle ?? a.hatAngle ?? 0, u);
          state.bodyFallAngle = lerp(a.bodyFallAngle ?? 0, b.bodyFallAngle ?? a.bodyFallAngle ?? 0, u);
          if (a.frontHand || b.frontHand) {
            const ah = a.frontHand ?? b.frontHand!;
            const bh = b.frontHand ?? a.frontHand!;
            state.ikTarget = {
              x: lerp(ah.x, bh.x, u) * panelW,
              y: lerp(ah.y, bh.y, u) * panelH,
            };
          }
          if (a.backHand || b.backHand) {
            const ah = a.backHand ?? b.backHand!;
            const bh = b.backHand ?? a.backHand!;
            state.backIkTarget = {
              x: lerp(ah.x, bh.x, u) * panelW,
              y: lerp(ah.y, bh.y, u) * panelH,
            };
          }
          const activeExpr = rawU >= 0.5 ? b.expression ?? a.expression : a.expression;
          if (activeExpr) state.expression = activeExpr;
          if (b.expression && a.expression && b.expression !== a.expression && Math.abs(tTwos - b.t) < 0.18) {
            state.headPopScale = 1.09;
          }
          state.carryPatchColor = rawU >= 0.5 ? b.carryPatchColor ?? a.carryPatchColor : a.carryPatchColor;
          break;
        }
      }
    }
    if (!actions || actions.length === 0) return state;
  }

  if (!actions || actions.length === 0) return state;

  // Track persistent position & expression from completed actions
  let prevExpr: PuppetExpression = "neutral";
  for (const act of actions) {
    if (tTwos >= act.tEnd) {
      if (act.toPos) {
        state.pos = { x: act.toPos.x * panelW, y: act.toPos.y * panelH };
      }
      if (act.expression) {
        state.expression = act.expression;
        prevExpr = act.expression;
      }
    }
  }

  // Apply active action(s)
  for (const act of actions) {
    if (tTwos < act.tStart || tTwos > act.tEnd) continue;
    const dur = Math.max(0.01, act.tEnd - act.tStart);
    const u = clamp((tTwos - act.tStart) / dur);

    if (act.expression) {
      state.expression = act.expression;
      // Head Swap Pop: 1.08x for first 0.16s (1-2 poses on twos)
      if (act.expression !== prevExpr && tTwos - act.tStart < 0.18) {
        state.headPopScale = 1.09;
      }
    }
    if (act.carryPatchColor) {
      state.carryPatchColor = act.carryPatchColor;
    }

    switch (act.type) {
      case "hop_in":
      case "hop_to": {
        const from = act.fromPos
          ? { x: act.fromPos.x * panelW, y: act.fromPos.y * panelH }
          : state.pos;
        const to = act.toPos
          ? { x: act.toPos.x * panelW, y: act.toPos.y * panelH }
          : state.pos;
        const hops = Math.max(2, Math.round(dur * 2.5));
        const hopPhase = (u * hops) % 1;
        const hopHeight = Math.sin(hopPhase * Math.PI) * 34;
        state.pos = {
          x: lerp(from.x, to.x, clamp(u * 1.05)),
          y: lerp(from.y, to.y, clamp(u * 1.05)) - hopHeight,
        };
        // Legs swing in air, squat on landing
        state.leftLegAngle = Math.sin(hopPhase * Math.PI * 2) * 0.45;
        state.rightLegAngle = -state.leftLegAngle;
        state.squatY = hopPhase > 0.82 ? 8 : 0;
        state.bodyLean = actor.facing * 0.08;
        break;
      }

      case "windup_slap": {
        // 0..0.55 wind-up lean back & tremble overhead -> 0.55..0.68 single in-between strike -> 0.68..1.0 rebound settle
        if (u < 0.55) {
          const wu = u / 0.55;
          const tremble = wu > 0.6 ? Math.sin(tTwos * 65) * 0.06 : 0;
          state.bodyLean = -actor.facing * 0.22 * wu + tremble;
          state.headAngle = -actor.facing * 0.14 * wu;
          state.ikTarget = {
            x: state.pos.x - actor.facing * 45,
            y: state.pos.y - 165,
          };
        } else if (u < 0.7) {
          // Single in-between smear frame landing the hit
          state.smearArc = true;
          state.bodyLean = actor.facing * 0.28;
          state.squatY = 12;
          state.ikTarget = act.ikTarget
            ? { x: act.ikTarget.x * panelW, y: act.ikTarget.y * panelH }
            : { x: state.pos.x + actor.facing * 95, y: state.pos.y - 30 };
        } else {
          // Spring rebound & settle
          const ru = (u - 0.7) / 0.3;
          const rebound = 1 - springOvershoot(ru, 5, 11);
          state.bodyLean = actor.facing * 0.22 * rebound;
          state.squatY = 10 * Math.max(0, rebound);
          state.ikTarget = act.ikTarget
            ? {
                x: lerp(act.ikTarget.x * panelW, state.pos.x + actor.facing * 55, clamp(ru)),
                y: lerp(act.ikTarget.y * panelH, state.pos.y - 60, clamp(ru)),
              }
            : null;
        }
        break;
      }

      case "stamp_foot":
      case "celebrate_stamps": {
        const stamps = act.type === "celebrate_stamps" ? 2 : 1;
        const cyc = (u * stamps) % 1;
        if (cyc < 0.4) {
          state.rightLegAngle = -actor.facing * 0.58 * (cyc / 0.4);
          state.bodyLean = -actor.facing * 0.1;
        } else if (cyc < 0.65) {
          state.rightLegAngle = 0.08;
          state.squatY = 11;
          state.bodyLean = actor.facing * 0.12;
        } else {
          state.squatY = lerp(11, 0, (cyc - 0.65) / 0.35);
        }
        if (act.type === "stamp_foot" && u > 0.38) {
          state.steamProgress = clamp((u - 0.38) / 0.62);
        }
        break;
      }

      case "hat_pop": {
        // Hat jumps off head and lands back with overshoot
        const arc = Math.sin(u * Math.PI);
        state.hatOffset = {
          x: -actor.facing * arc * 26,
          y: -arc * 88,
        };
        state.hatAngle = -actor.facing * arc * 0.68;
        state.headAngle = -actor.facing * arc * 0.18;
        break;
      }

      case "tear_fling": {
        if (u < 0.5) {
          const tu = u / 0.5;
          state.bodyLean = -actor.facing * 0.24 * tu;
          state.ikTarget = act.ikTarget
            ? {
                x: act.ikTarget.x * panelW - actor.facing * tu * 30,
                y: act.ikTarget.y * panelH - tu * 45,
              }
            : null;
        } else {
          const fu = (u - 0.5) / 0.5;
          state.smearArc = fu < 0.25;
          state.bodyLean = actor.facing * 0.25 * (1 - fu * 0.7);
          state.ikTarget = {
            x: state.pos.x + actor.facing * 105,
            y: state.pos.y - 115,
          };
        }
        break;
      }

      case "tug_fall": {
        if (u < 0.55) {
          // Tugging hard on curled corner, trembling
          const tremble = Math.sin(tTwos * 55) * 6;
          state.bodyLean = -actor.facing * 0.26;
          state.pos.x += tremble;
          state.ikTarget = act.ikTarget
            ? { x: act.ikTarget.x * panelW, y: act.ikTarget.y * panelH }
            : null;
        } else {
          // Falls flat on back with spring bounce
          const fu = clamp((u - 0.55) / 0.45);
          state.bodyFallAngle = -actor.facing * 1.18 * springOvershoot(fu, 5, 10);
          state.pos.x -= actor.facing * 42 * fu;
          state.leftLegAngle = actor.facing * 0.65 * fu;
          state.rightLegAngle = actor.facing * 0.45 * fu;
        }
        break;
      }

      case "hold_id_card": {
        state.ikTarget = act.ikTarget
          ? { x: act.ikTarget.x * panelW, y: act.ikTarget.y * panelH }
          : { x: state.pos.x + actor.facing * 82, y: state.pos.y - 78 };
        break;
      }

      case "hands_on_hips": {
        // Confident akimbo stance (matched to comic-history.mp4 France general)
        state.backArmPose = "hip";
        state.frontArmPose = "hip";
        state.bodyLean = Math.sin(u * Math.PI * 3) * 0.05;
        state.headAngle = -actor.facing * 0.06 + Math.sin(u * Math.PI * 4) * 0.04;
        state.squatY = Math.abs(Math.sin(u * Math.PI * 3)) * 5;
        break;
      }

      case "cross_arms": {
        // Defiant crossed arms + huffing breath (matched to comic-history.mp4 Prussia general)
        state.backArmPose = "cross";
        state.frontArmPose = "cross";
        state.bodyLean = -actor.facing * 0.05;
        state.squatY = Math.sin(u * Math.PI * 6) * 4;
        state.headAngle = Math.sin(u * Math.PI * 6) * 0.05;
        break;
      }

      case "point_declare": {
        // Dramatic arm thrust outward to point/declare
        const pop = springOvershoot(clamp(u / 0.25), 6, 11);
        state.backArmPose = "hip";
        state.frontArmPose = "point";
        state.bodyLean = actor.facing * 0.14 * pop;
        state.headAngle = actor.facing * 0.06 * pop;
        state.ikTarget = act.ikTarget
          ? { x: act.ikTarget.x * panelW, y: act.ikTarget.y * panelH }
          : { x: state.pos.x + actor.facing * 150, y: state.pos.y - 165 };
        break;
      }

      case "cheer_wave": {
        // Both arms raised high waving in triumph
        state.backArmPose = "raise";
        state.frontArmPose = "raise";
        state.armSwingPhase = tTwos * 8.0;
        const bounce = Math.abs(Math.sin(u * Math.PI * 4));
        state.squatY = -bounce * 18;
        state.leftLegAngle = Math.sin(u * Math.PI * 4) * 0.22;
        state.rightLegAngle = -state.leftLegAngle;
        state.headAngle = Math.sin(u * Math.PI * 4) * 0.09;
        break;
      }

      case "shake_head": {
        // Rapid head shake in refusal / disbelief + open palms
        state.backArmPose = "spread";
        state.frontArmPose = "spread";
        state.headAngle = Math.sin(u * Math.PI * 6) * 0.24;
        state.bodyLean = Math.sin(u * Math.PI * 3) * 0.06;
        break;
      }

      case "shock_recoil": {
        // Lean back in shock, arms flung wide, hat jumps
        const peak = Math.sin(clamp(u / 0.75) * Math.PI);
        state.backArmPose = "spread";
        state.frontArmPose = "spread";
        state.bodyLean = -actor.facing * 0.24 * peak;
        state.headPopScale = 1 + 0.12 * peak;
        state.hatOffset = { x: -actor.facing * 24 * peak, y: -74 * peak };
        state.hatAngle = -actor.facing * 0.55 * peak;
        state.squatY = 10 * peak;
        break;
      }

      case "walk_march": {
        // Crisp 12fps paper-puppet march from fromPos to toPos
        const from = act.fromPos
          ? { x: act.fromPos.x * panelW, y: act.fromPos.y * panelH }
          : state.pos;
        const to = act.toPos
          ? { x: act.toPos.x * panelW, y: act.toPos.y * panelH }
          : state.pos;
        const steps = Math.max(3, Math.round(dur * 3.2));
        const stride = Math.sin(u * steps * Math.PI * 2);
        state.pos = {
          x: lerp(from.x, to.x, clamp(u)),
          y: lerp(from.y, to.y, clamp(u)) - Math.abs(stride) * 14,
        };
        state.leftLegAngle = stride * 0.48;
        state.rightLegAngle = -stride * 0.48;
        state.backArmPose = "march";
        state.frontArmPose = "march";
        state.armSwingPhase = stride;
        state.bodyLean = actor.facing * 0.08;
        break;
      }

      case "bow_present": {
        // Respectful lean forward offering a document / treaty
        const bend = Math.sin(clamp(u) * Math.PI);
        state.bodyLean = actor.facing * 0.26 * bend;
        state.headAngle = actor.facing * 0.15 * bend;
        state.frontArmPose = "bow";
        state.ikTarget = {
          x: state.pos.x + actor.facing * 120,
          y: state.pos.y - 95,
        };
        break;
      }
    }
  }

  return state;
};

/** Draw brass split pin (#D9B158) at every paper puppet joint */
const drawBrassPin = (ctx: CanvasRenderingContext2D, x: number, y: number, r = 4.2): void => {
  ctx.save();
  ctx.shadowColor = "rgba(26, 20, 14, 0.35)";
  ctx.shadowOffsetX = 1;
  ctx.shadowOffsetY = 1.5;
  ctx.shadowBlur = 2;
  ctx.fillStyle = COMIC_PALETTE.brassPin;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = "transparent";

  // Subtle brass highlight & split-pin slot
  ctx.strokeStyle = COMIC_PALETTE.brassPinRim;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.45, y);
  ctx.lineTo(x + r * 0.45, y);
  ctx.stroke();
  ctx.restore();
};

/**
 * Draw a jointed cardstock limb segment between two joint pivots.
 * Uses Flow CLI extracted lineless cardstock PNG if available, otherwise
 * falls back to a matching lineless cream-rimmed paper cutout (NO thick black outlines).
 */
const drawCardstockLimb = (
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  thickness: number,
  fillColor: string,
  partImg?: HTMLImageElement,
  flipX = 1,
  extendEnd = 0
): void => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(a.x, a.y);
  // Part PNGs are authored vertically (pointing +Y), so rotate by (ang - PI/2)
  ctx.rotate(ang - Math.PI * 0.5);

  // Part-on-part cast shadow (3-4px)
  ctx.shadowColor = "rgba(26, 20, 14, 0.28)";
  ctx.shadowOffsetX = 2.5;
  ctx.shadowOffsetY = 3.5;
  ctx.shadowBlur = 4;

  if (partImg && partImg.complete && partImg.naturalWidth > 0) {
    const targetH = len + thickness * 0.75 + extendEnd;
    const aspect = partImg.naturalWidth / partImg.naturalHeight;
    const targetW = Math.min(thickness * 2.25, Math.max(thickness * 1.15, targetH * aspect));
    ctx.scale(flipX, 1);
    ctx.drawImage(partImg, -targetW * 0.5, -thickness * 0.35, targetW, targetH);
  } else {
    // Lineless cream-rimmed cardstock fallback (NO heavy black ink border)
    const totalH = len + thickness * 0.6 + extendEnd;
    ctx.fillStyle = COMIC_PALETTE.paper;
    ctx.beginPath();
    ctx.roundRect(-thickness * 0.58, -thickness * 0.35, thickness * 1.16, totalH, thickness * 0.55);
    ctx.fill();
    ctx.shadowColor = "transparent";

    ctx.fillStyle = fillColor;
    ctx.beginPath();
    ctx.roundRect(-thickness * 0.44, -thickness * 0.22, thickness * 0.88, totalH - thickness * 0.24, thickness * 0.42);
    ctx.fill();
  }
  ctx.restore();
};

/**
 * Draw a complete jointed cardstock paper puppet onto a panel canvas.
 * Assembles Flow CLI extracted lineless cardstock parts (head expressions, detachable hat,
 * armless torso, upper arm, forearm+hand, leg+boot) on brass split-pin FK/IK joints.
 */
/**
 * Base Hero Scale multiplier matched to `comic-history.mp4` reference:
 * Ensures main characters fill ~60-72% of panel height rather than floating tiny.
 */
const BASE_PUPPET_SCALE = 1.42;

export const drawPaperPuppet = (
  ctx: CanvasRenderingContext2D,
  actor: PuppetActorSpec,
  state: EvaluatedPuppetState,
  images: Record<string, HTMLImageElement>
): Vec2 => {
  const s = (actor.scale ?? 1.0) * BASE_PUPPET_SCALE;
  const f = actor.facing;

  const upperArmImg = actor.parts.upperArm ? images[actor.parts.upperArm] : undefined;
  const forearmImg = actor.parts.forearm ? images[actor.parts.forearm] : undefined;
  const legImg = actor.parts.leg ? images[actor.parts.leg] : undefined;
  const torsoImg = actor.parts.torso ? images[actor.parts.torso] : undefined;

  ctx.save();
  ctx.translate(state.pos.x, state.pos.y);

  // Cast shadow onto the map (13-19px rule)
  ctx.save();
  ctx.fillStyle = "rgba(26, 20, 14, 0.24)";
  ctx.beginPath();
  ctx.ellipse(8 * s, 12 * s, 56 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Apply squat, lean, or fall rotation
  ctx.translate(0, state.squatY * s);
  ctx.rotate(state.bodyFallAngle);

  const hipY = -62 * s;
  const shoulderY = -132 * s;
  const headY = -182 * s;

  // 1. Jointed Legs (FK around hip brass pins)
  const legLen = 58 * s;
  for (const side of [-1, 1] as const) {
    const hipX = side * 19 * s;
    const ang = side === -1 ? state.leftLegAngle : state.rightLegAngle;
    const foot: Vec2 = {
      x: hipX + Math.sin(ang) * legLen,
      y: hipY + Math.cos(ang) * legLen,
    };
    drawCardstockLimb(
      ctx,
      { x: hipX, y: hipY },
      foot,
      24 * s,
      actor.pantsColor,
      legImg,
      side * f,
      8 * s
    );
    // Fallback boot only when no leg PNG part is provided
    if (!legImg || !legImg.complete || legImg.naturalWidth === 0) {
      ctx.save();
      ctx.translate(foot.x, foot.y + 4 * s);
      ctx.fillStyle = COMIC_PALETTE.paper;
      ctx.beginPath();
      ctx.roundRect(-12 * s, -6 * s, 28 * s * f, 16 * s, 6 * s);
      ctx.fill();
      ctx.fillStyle = actor.bootColor;
      ctx.beginPath();
      ctx.roundRect(-9 * s, -4 * s, 23 * s * f, 12 * s, 5 * s);
      ctx.fill();
      ctx.restore();
    }
    drawBrassPin(ctx, hipX, hipY + 4 * s, 4.0 * s);
  }

  // Rotate upper body for lean
  ctx.save();
  ctx.translate(0, hipY);
  ctx.rotate(state.bodyLean);
  ctx.translate(0, -hipY);

  // 2. Back Arm (supports freeform 2-bone IK via backIkTarget OR preset backArmPose)
  const backShoulder: Vec2 = { x: -f * 32 * s, y: shoulderY + 6 * s };
  let backElbow: Vec2 = { x: -f * 50 * s, y: shoulderY + 34 * s };
  let backWrist: Vec2 = { x: -f * 34 * s, y: shoulderY + 62 * s };
  if (state.backIkTarget) {
    const localBack: Vec2 = {
      x: state.backIkTarget.x - state.pos.x,
      y: state.backIkTarget.y - state.pos.y - state.squatY * s,
    };
    const solved = solveTwoBoneIK(backShoulder, localBack, 42 * s, 40 * s, f as 1 | -1);
    backElbow = solved.elbow;
    backWrist = solved.wrist;
  } else if (state.backArmPose === "hip") {
    backElbow = { x: -f * 64 * s, y: shoulderY + 26 * s };
    backWrist = { x: -f * 32 * s, y: shoulderY + 54 * s };
  } else if (state.backArmPose === "cross") {
    backElbow = { x: -f * 46 * s, y: shoulderY + 32 * s };
    backWrist = { x: f * 10 * s, y: shoulderY + 38 * s };
  } else if (state.backArmPose === "raise") {
    const wave = Math.sin(state.armSwingPhase) * 14 * s;
    backElbow = { x: -f * 56 * s, y: shoulderY - 22 * s };
    backWrist = { x: -f * 64 * s + wave, y: shoulderY - 64 * s };
  } else if (state.backArmPose === "spread") {
    backElbow = { x: -f * 62 * s, y: shoulderY + 14 * s };
    backWrist = { x: -f * 84 * s, y: shoulderY - 8 * s };
  } else if (state.backArmPose === "march") {
    const sw = state.armSwingPhase * 28 * s;
    backElbow = { x: -f * 38 * s - sw * 0.5, y: shoulderY + 34 * s };
    backWrist = { x: -f * 26 * s - sw, y: shoulderY + 60 * s };
  }
  drawCardstockLimb(ctx, backShoulder, backElbow, 19 * s, actor.coatColor, upperArmImg, -f);
  drawCardstockLimb(ctx, backElbow, backWrist, 18 * s, actor.coatColor, forearmImg, -f, 10 * s);
  if (!forearmImg || !forearmImg.complete || forearmImg.naturalWidth === 0) {
    ctx.fillStyle = actor.skinColor ?? "#F4D6B8";
    ctx.beginPath();
    ctx.arc(backWrist.x, backWrist.y, 9 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBrassPin(ctx, backShoulder.x, backShoulder.y, 4.2 * s);
  drawBrassPin(ctx, backElbow.x, backElbow.y, 3.8 * s);

  // 3. Armless Cardstock Torso
  ctx.save();
  ctx.shadowColor = "rgba(26, 20, 14, 0.30)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.shadowBlur = 6;
  if (torsoImg && torsoImg.complete && torsoImg.naturalWidth > 0) {
    const tw = 112 * s;
    const th = (torsoImg.naturalHeight / torsoImg.naturalWidth) * tw;
    ctx.save();
    ctx.translate(0, shoulderY + 38 * s);
    ctx.scale(f, 1);
    ctx.drawImage(torsoImg, -tw * 0.5, -th * 0.5, tw, th);
    ctx.restore();
  } else {
    ctx.fillStyle = COMIC_PALETTE.paper;
    ctx.beginPath();
    ctx.roundRect(-42 * s, shoulderY - 6 * s, 84 * s, 84 * s, 16 * s);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = actor.coatColor;
    ctx.beginPath();
    ctx.roundRect(-36 * s, shoulderY, 72 * s, 72 * s, 12 * s);
    ctx.fill();
  }
  ctx.restore();

  // 4. Oversized Round Chibi Head (Lineless cardstock cutout with expression swap pop)
  const headSrc =
    state.expression === "shock"
      ? actor.parts.headShock ?? actor.parts.headNeutral
      : state.expression === "alt"
        ? actor.parts.headAlt ?? actor.parts.headNeutral
        : actor.parts.headNeutral;
  const headImg = headSrc ? images[headSrc] : undefined;

  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(state.headAngle);
  ctx.scale(state.headPopScale, state.headPopScale);
  ctx.shadowColor = "rgba(26, 20, 14, 0.30)";
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 6;
  ctx.shadowBlur = 6;

  if (headImg && headImg.complete && headImg.naturalWidth > 0) {
    const hw = 118 * s;
    const hh = (headImg.naturalHeight / headImg.naturalWidth) * hw;
    ctx.save();
    ctx.scale(f, 1);
    ctx.drawImage(headImg, -hw * 0.5, -hh * 0.55, hw, hh);
    ctx.restore();
  } else {
    ctx.fillStyle = COMIC_PALETTE.paper;
    ctx.beginPath();
    ctx.arc(0, 0, 48 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = actor.skinColor ?? "#F4D6B8";
    ctx.beginPath();
    ctx.arc(0, 0, 42 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COMIC_PALETTE.ink;
    ctx.beginPath();
    ctx.arc(f * 12 * s, -4 * s, 4 * s, 0, Math.PI * 2);
    ctx.arc(f * 24 * s, -4 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Detached Cardstock Hat (flies off on impact!)
  const hatImg = actor.parts.hat ? images[actor.parts.hat] : undefined;
  if (hatImg && hatImg.complete && hatImg.naturalWidth > 0) {
    ctx.save();
    ctx.translate(state.hatOffset.x * s, -54 * s + state.hatOffset.y * s);
    ctx.rotate(state.hatAngle);
    ctx.scale(f, 1);
    const hatW = 136 * s;
    const hatH = (hatImg.naturalHeight / hatImg.naturalWidth) * hatW;
    ctx.drawImage(hatImg, -hatW * 0.5, -hatH * 0.65, hatW, hatH);
    ctx.restore();
  }
  ctx.restore();

  // Neck brass pin
  drawBrassPin(ctx, 0, shoulderY - 4 * s, 4.0 * s);

  // 6. Front Arm with Two-Bone Inverse Kinematics (IK) + Cardstock Segments + Brass Pins
  const frontShoulder: Vec2 = { x: f * 32 * s, y: shoulderY + 6 * s };
  let defaultFrontTarget: Vec2 = { x: f * 36 * s, y: shoulderY + 62 * s };
  if (state.frontArmPose === "hip") {
    defaultFrontTarget = { x: f * 28 * s, y: shoulderY + 54 * s };
  } else if (state.frontArmPose === "cross") {
    defaultFrontTarget = { x: -f * 16 * s, y: shoulderY + 36 * s };
  } else if (state.frontArmPose === "raise") {
    const wave = Math.sin(state.armSwingPhase + 0.8) * 14 * s;
    defaultFrontTarget = { x: f * 62 * s + wave, y: shoulderY - 66 * s };
  } else if (state.frontArmPose === "spread") {
    defaultFrontTarget = { x: f * 84 * s, y: shoulderY - 6 * s };
  } else if (state.frontArmPose === "march") {
    const sw = state.armSwingPhase * 28 * s;
    defaultFrontTarget = { x: f * 30 * s + sw, y: shoulderY + 58 * s };
  }

  const localTarget: Vec2 = state.ikTarget
    ? {
        x: state.ikTarget.x - state.pos.x,
        y: state.ikTarget.y - state.pos.y - state.squatY * s,
      }
    : defaultFrontTarget;

  // In Canvas 2D (+Y down), bendDir = -f bends the elbow OUTWARD away from the torso
  const { elbow, wrist } = solveTwoBoneIK(frontShoulder, localTarget, 42 * s, 40 * s, (-f) as 1 | -1);
  drawCardstockLimb(ctx, frontShoulder, elbow, 19 * s, actor.coatColor, upperArmImg, f);
  drawCardstockLimb(ctx, elbow, wrist, 18 * s, actor.coatColor, forearmImg, f, 10 * s);

  // Fallback hand only when no forearm+hand PNG part is provided
  if (!forearmImg || !forearmImg.complete || forearmImg.naturalWidth === 0) {
    ctx.fillStyle = COMIC_PALETTE.paper;
    ctx.beginPath();
    ctx.arc(wrist.x, wrist.y, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = actor.skinColor ?? "#F4D6B8";
    ctx.beginPath();
    ctx.arc(wrist.x, wrist.y, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional carried mini paper patch in hand
  if (state.carryPatchColor) {
    ctx.save();
    ctx.translate(wrist.x + f * 14 * s, wrist.y - 6 * s);
    ctx.rotate(f * 0.22);
    ctx.fillStyle = COMIC_PALETTE.paper;
    ctx.fillRect(-20 * s, -15 * s, 40 * s, 30 * s);
    ctx.fillStyle = state.carryPatchColor;
    ctx.fillRect(-16 * s, -12 * s, 32 * s, 24 * s);
    ctx.restore();
  }

  drawBrassPin(ctx, frontShoulder.x, frontShoulder.y, 4.4 * s);
  drawBrassPin(ctx, elbow.x, elbow.y, 3.8 * s);

  // 7. Single-frame Ink Motion Arcs on big strike
  if (state.smearArc) {
    ctx.save();
    ctx.strokeStyle = COMIC_PALETTE.ink;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(
        frontShoulder.x,
        frontShoulder.y,
        (54 + i * 14) * s,
        f > 0 ? -1.4 : Math.PI + 0.3,
        f > 0 ? 0.45 : Math.PI + 1.6
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // 8. Two Paper Clouds of Steam on anger stamp
  if (state.steamProgress > 0.02 && state.steamProgress < 0.98) {
    const sp = state.steamProgress;
    for (const dir of [-1, 1]) {
      const cx = dir * (48 + sp * 36) * s;
      const cy = headY - (18 + sp * 38) * s;
      const r = (13 + Math.sin(sp * Math.PI) * 9) * s;
      ctx.save();
      ctx.fillStyle = COMIC_PALETTE.paperBack;
      ctx.strokeStyle = COMIC_PALETTE.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx + dir * r * 0.7, cy - r * 0.25, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore(); // end upper-body lean
  ctx.restore(); // end actor transform

  // Return anchor point above actor's head for speech bubble placement
  return { x: state.pos.x, y: state.pos.y + headY - 12 * s };
};

