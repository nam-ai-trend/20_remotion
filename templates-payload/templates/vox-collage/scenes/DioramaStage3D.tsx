import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { ThreeCanvas } from "@remotion/three";
import {
  Easing,
  continueRender,
  delayRender,
  interpolate,
  random,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { useStep } from "../effects";
import type {
  DioramaArcTransfer,
  DioramaLayer,
  DioramaPhysicsSpill,
  DioramaScaleRig,
  DioramaScatterCluster,
  DioramaSpotlightReveal,
  DioramaStackBuild,
} from "../types";

const PX_PER_UNIT = 180; // At fov=30, camZ=11.2 -> visible height ~6.0 units (1080px / 180)
const CAM_Z = 11.2;

const pxToWorldX = (x: number) => (x - 960) / PX_PER_UNIT;
const pxToWorldY = (y: number) => (540 - y) / PX_PER_UNIT;

const quantizeStep = (frame: number, fps: number, stepFps = 12): number => {
  const stepSize = Math.max(1, fps / stepFps);
  return Math.floor(frame / stepSize) * stepSize;
};

const quantize12fps = (frame: number, fps: number): number => quantizeStep(frame, fps, 12);

/**
 * Tactile stop-motion easing profiles:
 * - "cubic": smooth in-out
 * - "overshoot": snappy back-out overshoot that lands with craft punch
 * - "snap-anticipation": pulls back slightly (-0.14) before whipping forward with overshoot
 */
const evalMoveEasing = (t: number, mode: "cubic" | "overshoot" | "snap-anticipation" = "overshoot"): number => {
  const clamped = Math.max(0, Math.min(1, t));
  if (mode === "cubic") {
    return Easing.inOut(Easing.cubic)(clamped);
  }
  if (mode === "overshoot") {
    return Easing.out(Easing.back(1.55))(clamped);
  }
  // snap-anticipation: 0..0.18 pull back, 0.18..0.82 whip to 1.09, 0.82..1.0 settle to 1.0
  if (clamped < 0.18) {
    const u = clamped / 0.18;
    return -0.14 * Math.sin(u * Math.PI * 0.5);
  }
  if (clamped < 0.82) {
    const u = (clamped - 0.18) / 0.64;
    const ease = 1 - Math.pow(1 - u, 3);
    return -0.14 + 1.23 * ease;
  }
  const u = (clamped - 0.82) / 0.18;
  return 1.09 - 0.09 * (1 - Math.pow(1 - u, 2));
};

/**
 * Loads all unique PNG textures once with Remotion delayRender/continueRender
 * so headless rendering never flashes untextured planes.
 */
function useLoadedTextures(srcs: string[]): Record<string, THREE.Texture> {
  const key = srcs.join("|");
  const [textures, setTextures] = useState<Record<string, THREE.Texture>>({});

  useEffect(() => {
    const unique = Array.from(new Set(srcs.filter(Boolean)));
    if (unique.length === 0) return;

    const handle = delayRender(`Loading ${unique.length} Vox 3D cutout textures`);
    const loader = new THREE.TextureLoader();
    let cancelled = false;
    const loaded: Record<string, THREE.Texture> = {};

    Promise.all(
      unique.map(
        (src) =>
          new Promise<void>((resolve) => {
            loader.load(
              staticFile(src),
              (tex) => {
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = 4;
                tex.needsUpdate = true;
                loaded[src] = tex;
                resolve();
              },
              undefined,
              () => resolve(),
            );
          }),
      ),
    ).then(() => {
      if (!cancelled) {
        setTextures(loaded);
      }
      continueRender(handle);
    });

    return () => {
      cancelled = true;
      Object.values(loaded).forEach((t) => t.dispose());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return textures;
}

/**
 * Single 3D paper-cutout standee with alpha-tested silhouette castShadow
 * and 12fps stop-motion choreography.
 */
const PaperStandee3D: React.FC<{
  layer: DioramaLayer;
  texture?: THREE.Texture;
}> = ({ layer, texture }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stepFps = layer.stepFps ?? 12;
  const step = useStep(stepFps);

  const depthMaterial = useMemo(() => {
    if (!texture) return undefined;
    return new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: texture,
      alphaTest: 0.45,
    });
  }, [texture]);

  useEffect(() => {
    return () => {
      depthMaterial?.dispose();
    };
  }, [depthMaterial]);

  const delay = layer.delayFrames ?? 2;
  const local = frame - delay;
  if (!texture || local < 0) return null;

  let exitScale = 1;
  if (layer.exitFrame !== undefined && frame >= layer.exitFrame) {
    exitScale = interpolate(frame - layer.exitFrame, [0, 6], [1, 0], { extrapolateRight: "clamp" });
    if (exitScale <= 0.01) return null;
  }

  const steppedLocal = quantizeStep(local, fps, stepFps);
  const spr = spring({
    frame: steppedLocal,
    fps,
    config: { damping: 11, stiffness: 230, mass: 0.6 },
  });

  const squashAmp = layer.squashAmp ?? 0.08;
  const enterStyle = layer.enterStyle ?? "pop";
  let enterX = 0;
  let enterY = 0;
  let enterScaleX = 1;
  let enterScaleY = 1;
  let enterTiltX = 0;
  let enterTiltY = 0;
  if (enterStyle === "pop") {
    const s = interpolate(spr, [0, 1], [0.64, 1.0]);
    enterScaleX = s;
    enterScaleY = s;
    enterY = interpolate(spr, [0, 1], [-0.25, 0]);
  } else if (enterStyle === "pop-overshoot") {
    const env = Math.max(0, 1 - steppedLocal / 14);
    const sq = Math.sin(steppedLocal * 0.75) * squashAmp * 1.4 * env;
    const s = interpolate(spr, [0, 1], [0.42, 1.0]);
    enterScaleX = s * (1 + sq);
    enterScaleY = s * (1 - sq);
    enterY = interpolate(spr, [0, 1], [-0.36, 0]);
  } else if (enterStyle === "slap") {
    // Paper slapped flat onto the diorama stage from a tilted 3D angle
    const u = Math.min(1, steppedLocal / 8);
    const slapE = evalMoveEasing(u, "overshoot");
    const env = Math.max(0, 1 - steppedLocal / 12);
    const sq = Math.sin(u * Math.PI) * squashAmp * 1.6 * env;
    enterScaleX = interpolate(slapE, [0, 1], [1.22, 1.0]) * (1 + sq);
    enterScaleY = interpolate(slapE, [0, 1], [1.22, 1.0]) * (1 - sq);
    enterY = interpolate(slapE, [0, 1], [0.45, 0]);
    enterTiltX = interpolate(Math.min(1, u * 1.25), [0, 1], [-0.55, 0]);
    enterTiltY = interpolate(Math.min(1, u * 1.25), [0, 1], [0.35, 0]);
  } else if (enterStyle === "stamp-drop") {
    // Heavy vertical slam drop (padlock, stamp, gavel, barrier) with damped squash impact
    const u = Math.min(1, steppedLocal / 7);
    const slam = Math.pow(u, 2.2);
    enterY = interpolate(slam, [0, 1], [2.4, 0]);
    const impactAge = Math.max(0, steppedLocal - 7);
    const env = Math.max(0, 1 - impactAge / 10);
    const bounce = u >= 1 ? Math.sin(impactAge * 1.1) * squashAmp * 2.0 * env : 0;
    enterScaleX = 1 + bounce;
    enterScaleY = 1 - bounce;
  } else if (enterStyle === "slide-up") {
    enterY = interpolate(spr, [0, 1], [-1.5, 0]);
  } else if (enterStyle === "slide-left") {
    enterX = interpolate(spr, [0, 1], [1.8, 0]);
  } else if (enterStyle === "slide-right") {
    enterX = interpolate(spr, [0, 1], [-1.8, 0]);
  } else if (enterStyle === "drop") {
    enterY = interpolate(spr, [0, 1], [1.7, 0]);
  }

  // Stepped travel (supports multi-stage keyframes OR single moveToX/Y + parabolic arc)
  const baseX = layer.x ?? 960;
  const baseY = layer.y ?? 540;
  const baseRot = layer.rotate ?? 0;
  const easingMode = layer.moveEasing ?? "overshoot";

  let curPxX = baseX;
  let curPxY = baseY;
  let curRotDeg = baseRot;
  let kfScale = 1;
  let kfSquash = 0;

  if (layer.keyframes && layer.keyframes.length > 0) {
    const qFrame = quantizeStep(frame, fps, stepFps);
    const kfs = [
      { frame: delay, x: baseX, y: baseY, rotate: baseRot, scale: 1 },
      ...layer.keyframes,
    ];
    let prev = kfs[0];
    let next = kfs[kfs.length - 1];
    for (let i = 0; i < kfs.length - 1; i++) {
      if (qFrame >= kfs[i].frame && qFrame <= kfs[i + 1].frame) {
        prev = kfs[i];
        next = kfs[i + 1];
        break;
      }
      if (qFrame > kfs[i + 1].frame) {
        prev = kfs[i + 1];
        next = kfs[i + 1];
      }
    }
    const span = Math.max(1, next.frame - prev.frame);
    const rawT = prev === next ? 1 : (qFrame - prev.frame) / span;
    const eT = evalMoveEasing(rawT, easingMode);
    curPxX = interpolate(eT, [0, 1], [prev.x ?? baseX, next.x ?? prev.x ?? baseX]);
    curPxY = interpolate(eT, [0, 1], [prev.y ?? baseY, next.y ?? prev.y ?? baseY]);
    curRotDeg = interpolate(eT, [0, 1], [prev.rotate ?? baseRot, next.rotate ?? prev.rotate ?? baseRot]);
    kfScale = interpolate(eT, [0, 1], [prev.scale ?? 1, next.scale ?? prev.scale ?? 1]);
    if (prev !== next) {
      kfSquash = Math.sin(Math.min(1, Math.max(0, rawT)) * Math.PI) * squashAmp;
    }
  } else {
    const moveStart = layer.moveStartFrame ?? delay;
    const moveDur = Math.max(1, layer.moveDurationFrames ?? 45);
    const moveStepped = quantizeStep(Math.max(0, frame - moveStart), fps, stepFps);
    const rawMoveT = Math.max(0, Math.min(1, moveStepped / moveDur));
    const moveT = evalMoveEasing(rawMoveT, easingMode);
    curPxX = layer.moveToX !== undefined ? interpolate(moveT, [0, 1], [baseX, layer.moveToX]) : baseX;
    curPxY = layer.moveToY !== undefined ? interpolate(moveT, [0, 1], [baseY, layer.moveToY]) : baseY;
    if (layer.moveArcHeightPx) {
      curPxY -= Math.sin(rawMoveT * Math.PI) * layer.moveArcHeightPx;
    }

    const rotStart = layer.rotateStartFrame ?? delay;
    const rotDur = Math.max(1, layer.rotateDurationFrames ?? 45);
    const rotStepped = quantizeStep(Math.max(0, frame - rotStart), fps, stepFps);
    const rawRotT = Math.max(0, Math.min(1, rotStepped / rotDur));
    const rotT = evalMoveEasing(rawRotT, easingMode);
    curRotDeg = layer.rotateTo !== undefined ? interpolate(rotT, [0, 1], [baseRot, layer.rotateTo]) : baseRot;
  }

  // Continuous stop-motion acting loops (respects optional motionStartFrame..motionEndFrame so characters HOLD still!)
  const motion = layer.motion ?? "none";
  const mStart = layer.motionStartFrame ?? 0;
  const mEnd = layer.motionEndFrame ?? Number.POSITIVE_INFINITY;
  const isMotionActive = frame >= mStart && frame <= mEnd;
  // Smooth 6-frame taper out when motionEndFrame is reached so landing into Hold feels grounded
  const motionFadeOut =
    layer.motionEndFrame !== undefined
      ? interpolate(frame, [layer.motionEndFrame - 6, layer.motionEndFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 1;
  const mAmp = isMotionActive ? (layer.motionAmp ?? 1.0) * motionFadeOut : 0;
  let loopX = 0;
  let loopY = 0;
  let loopRDeg = 0;
  let loopScaleX = 1;
  let loopScaleY = 1;
  const phase = step * (stepFps === 6 ? 1.15 : 0.68);
  if (mAmp > 0.001 && motion === "walk") {
    const bounce = Math.abs(Math.sin(phase * 1.15));
    loopY = bounce * 0.11 * mAmp;
    loopRDeg = Math.sin(phase * 1.15) * 3.8 * mAmp;
    loopScaleX = 1 + (0.5 - bounce) * squashAmp * 0.7 * mAmp;
    loopScaleY = 1 - (0.5 - bounce) * squashAmp * 0.7 * mAmp;
  } else if (mAmp > 0.001 && motion === "sway") {
    loopRDeg = Math.sin(phase * 0.78) * 5.0 * mAmp;
    loopY = Math.sin(phase * 1.56) * 0.025 * mAmp;
  } else if (mAmp > 0.001 && motion === "bob") {
    loopY = Math.sin(phase * 0.88) * 0.075 * mAmp;
    loopRDeg = Math.cos(phase * 0.88) * 1.8 * mAmp;
  } else if (mAmp > 0.001 && motion === "pulse") {
    const p = Math.sin(phase * 1.1) * 0.055 * mAmp;
    loopScaleX = 1 + p;
    loopScaleY = 1 + p;
  } else if (mAmp > 0.001 && motion === "shake") {
    loopX = (random(`${layer.id}-shx-${step}`) - 0.5) * 0.11 * mAmp;
    loopY = (random(`${layer.id}-shy-${step}`) - 0.5) * 0.11 * mAmp;
    loopRDeg = (random(`${layer.id}-shr-${step}`) - 0.5) * 5.2 * mAmp;
  } else if (mAmp > 0.001 && motion === "grab") {
    const cyc = (phase * 0.55) % (Math.PI * 2);
    const lunge = cyc < 1.2 ? -Math.sin((cyc / 1.2) * Math.PI) * 0.16 : Math.sin(((cyc - 1.2) / 5.08) * Math.PI) * 0.28;
    loopX = lunge * mAmp;
    loopRDeg = lunge * 12 * mAmp;
  } else if (mAmp > 0.001 && motion === "breathe-act") {
    const lean = Math.sin(phase * 0.55);
    const nod = Math.sin(phase * 1.1);
    loopRDeg = lean * 2.4 * mAmp;
    loopY = Math.abs(nod) * 0.035 * mAmp;
    loopScaleX = 1 - nod * 0.015 * mAmp;
    loopScaleY = 1 + nod * 0.02 * mAmp;
  } else if (mAmp > 0.001 && motion === "drawer-pop") {
    const pop = Math.max(0, Math.sin(phase * 0.95));
    loopX = pop * 0.14 * mAmp + (random(`${layer.id}-dpx-${step}`) - 0.5) * 0.04 * mAmp;
    loopRDeg = (pop * 4.2 + (random(`${layer.id}-dpr-${step}`) - 0.5) * 2.5) * mAmp;
  } else if (mAmp > 0.001 && motion === "flicker") {
    const f = random(`${layer.id}-flk-${step}`) > 0.45 ? 1 : -1;
    loopScaleX = 1 + f * 0.045 * mAmp;
    loopScaleY = 1 + f * 0.045 * mAmp;
    loopRDeg = f * 2.2 * mAmp;
  }

  // Subtle hand-placed paper boil jitter (default restrained so characters don't jitter nervously)
  const amp = layer.flutter ?? 0.15;
  const jx = (random(`${layer.id}-lx-${step}`) - 0.5) * 0.016 * amp;
  const jy = (random(`${layer.id}-ly-${step}`) - 0.5) * 0.016 * amp;
  const jRotDeg = (random(`${layer.id}-rz-${step}`) - 0.5) * 0.9 * amp;

  // Preserve image natural aspect ratio inside (width, height) box
  const imgW = (texture.image as HTMLImageElement | undefined)?.width || 1;
  const imgH = (texture.image as HTMLImageElement | undefined)?.height || 1;
  const aspect = imgW / Math.max(1, imgH);
  const boxW = (layer.width ?? 320) / PX_PER_UNIT;
  const boxH = (layer.height ?? 320) / PX_PER_UNIT;
  let planeW = boxW;
  let planeH = boxW / aspect;
  if (planeH > boxH) {
    planeH = boxH;
    planeW = boxH * aspect;
  }

  // Optional 3D Y-axis hinge reveal (vault door, drawer, iron gate, ledger cover)
  let hingeYRad = 0;
  if (layer.hingeYFromDeg !== undefined && layer.hingeYToDeg !== undefined) {
    const hStart = layer.hingeStartFrame ?? delay + 10;
    const hDur = Math.max(1, layer.hingeDurationFrames ?? 22);
    const hStepped = quantizeStep(Math.max(0, frame - hStart), fps, stepFps);
    const hT = evalMoveEasing(Math.max(0, Math.min(1, hStepped / hDur)), "overshoot");
    hingeYRad = (interpolate(hT, [0, 1], [layer.hingeYFromDeg, layer.hingeYToDeg]) * Math.PI) / 180;
  }

  const worldX = pxToWorldX(curPxX) + enterX + loopX + jx;
  const worldY = pxToWorldY(curPxY) + enterY + loopY + jy;
  const worldZ = layer.z3d ?? ((layer.zIndex ?? 10) - 10) * 0.14;
  const rotZ = -((curRotDeg + loopRDeg + jRotDeg) * Math.PI) / 180;
  const tiltX = ((layer.tiltXDeg ?? 0) * Math.PI) / 180 + enterTiltX;
  const tiltY = ((layer.tiltYDeg ?? 0) * Math.PI) / 180 + enterTiltY + hingeYRad;
  const sx = enterScaleX * exitScale * loopScaleX * kfScale * (1 + kfSquash) * (layer.flipX ? -1 : 1);
  const sy = enterScaleY * exitScale * loopScaleY * kfScale * (1 - kfSquash);

  // Local brass-pin pivot offset so feet stay planted or arms swing from shoulder
  const pivOffX = (layer.pivotOffset?.[0] ?? 0) * planeW;
  const pivOffY = (layer.pivotOffset?.[1] ?? 0) * planeH;

  return (
    <group
      position={[worldX + pivOffX, worldY + pivOffY, worldZ]}
      rotation={[tiltX, tiltY, rotZ]}
      scale={[sx, sy, 1]}
    >
      <mesh
        position={[-pivOffX, -pivOffY, 0]}
        castShadow={layer.shadow !== "none"}
        receiveShadow
        customDepthMaterial={depthMaterial}
      >
        <planeGeometry args={[planeW, planeH]} />
        <meshStandardMaterial
          map={texture}
          transparent
          alphaTest={0.45}
          roughness={0.92}
          metalness={0.02}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};

/**
 * Articulated 3D Cardboard Balance Scale Rig:
 * - Base stays planted on the tabletop
 * - Beam pivots around the top fulcrum in 12fps stop-motion
 * - Left & right hanging pans + payload cutouts stay perfectly level via counter-rotation!
 */
const BalanceScaleRig3D: React.FC<{
  rig: DioramaScaleRig;
  textures: Record<string, THREE.Texture>;
}> = ({ rig, textures }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(12);

  const baseTex = textures[rig.baseSrc];
  const beamTex = textures[rig.beamSrc];
  const panTex = textures[rig.panSrc];

  const baseDepth = useMemo(
    () => (baseTex ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: baseTex, alphaTest: 0.45 }) : undefined),
    [baseTex],
  );
  const beamDepth = useMemo(
    () => (beamTex ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: beamTex, alphaTest: 0.45 }) : undefined),
    [beamTex],
  );
  const panDepth = useMemo(
    () => (panTex ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: panTex, alphaTest: 0.45 }) : undefined),
    [panTex],
  );

  useEffect(() => {
    return () => {
      baseDepth?.dispose();
      beamDepth?.dispose();
      panDepth?.dispose();
    };
  }, [baseDepth, beamDepth, panDepth]);

  const start = rig.tiltStartFrame ?? 18;
  const dur = Math.max(1, rig.tiltDurationFrames ?? 65);
  const stepped = quantize12fps(Math.max(0, frame - start), fps);
  const rawT = Math.max(0, Math.min(1, stepped / dur));
  // Heavy physical scale motion: slight anticipation lift -> heavy drop -> damped bounce settle
  let physT = 0;
  if (rawT < 0.16) {
    physT = -0.14 * Math.sin((rawT / 0.16) * Math.PI);
  } else if (rawT < 0.62) {
    const u = (rawT - 0.16) / 0.46;
    physT = Math.pow(u, 2.2) * 1.14;
  } else {
    const u = (rawT - 0.62) / 0.38;
    physT = 1.0 + Math.cos(u * Math.PI * 2.5) * 0.14 * Math.exp(-u * 2.8);
  }
  const wobbleDeg = Math.sin(step * 0.65) * 0.9;
  const beamDeg = interpolate(physT, [0, 1], [rig.fromDeg ?? -2, rig.toDeg ?? 13]) + wobbleDeg;
  const beamRad = -(beamDeg * Math.PI) / 180; // clockwise tilt = negative Z in Three.js
  // Subtle pendulum inertia on hanging pans when the beam drops fast
  const panSwingRad =
    rawT > 0.16 && rawT < 0.95 ? Math.sin((rawT - 0.16) * Math.PI * 4.5) * 0.08 * Math.exp(-(rawT - 0.16) * 2.6) : 0;

  const cx = pxToWorldX(rig.x ?? 960);
  const cy = pxToWorldY(rig.y ?? 580);
  const armHalf = (rig.armSpanPx ?? 640) / 2 / PX_PER_UNIT;
  const fulcrumOffsetY = (rig.fulcrumOffsetYPx ?? 215) / PX_PER_UNIT;

  const aspectOf = (tex?: THREE.Texture) => {
    const img = tex?.image as HTMLImageElement | undefined;
    return img && img.height ? img.width / img.height : 1;
  };

  const renderPayload = (items: DioramaLayer[] | undefined, sidePrefix: string) =>
    items?.map((item) => {
      const tex = textures[item.src];
      if (!tex) return null;
      const asp = aspectOf(tex);
      const boxW = (item.width ?? 180) / PX_PER_UNIT;
      const boxH = (item.height ?? 180) / PX_PER_UNIT;
      let pw = boxW;
      let ph = boxW / asp;
      if (ph > boxH) {
        ph = boxH;
        pw = boxH * asp;
      }
      const ox = (item.x ?? 0) / PX_PER_UNIT;
      const oy = -(item.y ?? 0) / PX_PER_UNIT;
      const oz = item.z3d ?? 0.08;
      return (
        <mesh key={`${sidePrefix}-${item.id}`} position={[ox, oy, oz]} castShadow receiveShadow>
          <planeGeometry args={[pw, ph]} />
          <meshStandardMaterial map={tex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
        </mesh>
      );
    });

  const rigScale = rig.scale ?? 1.0;

  return (
    <group position={[cx, cy, rig.z3d ?? 0.1]} scale={[rigScale, rigScale, 1]}>
      {/* Stationary central pillar & base */}
      {baseTex && (
        <mesh position={[0, -0.05, -0.04]} castShadow receiveShadow customDepthMaterial={baseDepth}>
          <planeGeometry args={[2.3 * aspectOf(baseTex), 2.85]} />
          <meshStandardMaterial map={baseTex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Pivoting beam group anchored at fulcrum */}
      <group position={[0, fulcrumOffsetY, 0.04]} rotation={[0, 0, beamRad]}>
        {beamTex && (
          <mesh position={[0, 0, 0]} castShadow receiveShadow customDepthMaterial={beamDepth}>
            <planeGeometry args={[armHalf * 2.15, (armHalf * 2.15) / Math.max(2.2, aspectOf(beamTex))]} />
            <meshStandardMaterial map={beamTex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        )}

        {/* Left hanging pan (counter-rotated + subtle pendulum inertia!) */}
        <group position={[-armHalf, -0.05, 0.06]} rotation={[0, 0, -beamRad + panSwingRad]}>
          {/* Crisp 3D cardboard strings connecting beam tip to pan rim */}
          <mesh position={[-0.42, -0.62, -0.01]} rotation={[0, 0, -0.32]} castShadow>
            <boxGeometry args={[0.032, 1.32, 0.02]} />
            <meshStandardMaterial color="#B59268" roughness={0.95} />
          </mesh>
          <mesh position={[0.42, -0.62, -0.01]} rotation={[0, 0, 0.32]} castShadow>
            <boxGeometry args={[0.032, 1.32, 0.02]} />
            <meshStandardMaterial color="#B59268" roughness={0.95} />
          </mesh>
          {panTex && (
            <mesh position={[0, -1.24, 0.02]} castShadow receiveShadow customDepthMaterial={panDepth}>
              <planeGeometry args={[1.85, 1.85 / Math.max(1.2, aspectOf(panTex))]} />
              <meshStandardMaterial map={panTex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
            </mesh>
          )}
          <group position={[0, -0.95, 0.08]}>{renderPayload(rig.leftItems, "L")}</group>
        </group>

        {/* Right hanging pan (counter-rotated + subtle pendulum inertia!) */}
        <group position={[armHalf, -0.05, 0.06]} rotation={[0, 0, -beamRad - panSwingRad]}>
          <mesh position={[-0.46, -0.62, -0.01]} rotation={[0, 0, -0.34]} castShadow>
            <boxGeometry args={[0.032, 1.32, 0.02]} />
            <meshStandardMaterial color="#B59268" roughness={0.95} />
          </mesh>
          <mesh position={[0.46, -0.62, -0.01]} rotation={[0, 0, 0.34]} castShadow>
            <boxGeometry args={[0.032, 1.32, 0.02]} />
            <meshStandardMaterial color="#B59268" roughness={0.95} />
          </mesh>
          {panTex && (
            <mesh position={[0, -1.24, 0.02]} castShadow receiveShadow customDepthMaterial={panDepth}>
              <planeGeometry args={[2.05, 2.05 / Math.max(1.2, aspectOf(panTex))]} />
              <meshStandardMaterial map={panTex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
            </mesh>
          )}
          <group position={[0, -0.92, 0.08]}>{renderPayload(rig.rightItems, "R")}</group>
        </group>
      </group>
    </group>
  );
};

/**
 * Shared depth-material cache per texture so 50+ scatter/spill cutouts cast
 * accurate alpha-tested shadows with zero redundant GPU shader allocations.
 */
function useDepthMaterials(textures: Record<string, THREE.Texture>): Record<string, THREE.MeshDepthMaterial> {
  const mats = useMemo(() => {
    const out: Record<string, THREE.MeshDepthMaterial> = {};
    for (const [k, tex] of Object.entries(textures)) {
      out[k] = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: tex,
        alphaTest: 0.45,
      });
    }
    return out;
  }, [textures]);

  useEffect(() => {
    return () => {
      Object.values(mats).forEach((m) => m.dispose());
    };
  }, [mats]);

  return mats;
}

/**
 * Dense clustered ground/tabletop props that stay alive at 12fps and hop/roll
 * reactively when `impactFrame` hits (e.g., when the heavy balance scale drops).
 */
const ScatterCluster3D: React.FC<{
  cluster: DioramaScatterCluster;
  textures: Record<string, THREE.Texture>;
  depthMats: Record<string, THREE.MeshDepthMaterial>;
}> = ({ cluster, textures, depthMats }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(12);
  const seedBase = cluster.seed ?? 101;
  const live = cluster.liveAmp ?? 0.85;

  const items = useMemo(() => {
    return Array.from({ length: cluster.count }, (_, i) => {
      const k = `${cluster.id}-${seedBase}-${i}`;
      const src = cluster.srcs[i % cluster.srcs.length];
      // Bias slightly toward smaller & medium pieces with occasional large anchor
      const rSize = Math.pow(random(`${k}-sz`), 1.15);
      const sizePx = cluster.sizeRange[0] + rSize * (cluster.sizeRange[1] - cluster.sizeRange[0]);
      const x = cluster.xRange[0] + random(`${k}-x`) * (cluster.xRange[1] - cluster.xRange[0]);
      const y = cluster.yRange[0] + random(`${k}-y`) * (cluster.yRange[1] - cluster.yRange[0]);
      const zMin = cluster.zRange?.[0] ?? 0.25;
      const zMax = cluster.zRange?.[1] ?? 0.95;
      const z = zMin + random(`${k}-z`) * (zMax - zMin);
      const baseRot = (random(`${k}-r`) - 0.5) * 90;
      const phase = random(`${k}-ph`) * Math.PI * 2;
      const rollDir = random(`${k}-rd`) > 0.5 ? 1 : -1;
      const hopPower = 0.55 + random(`${k}-hp`) * 0.95;
      const delay = Math.floor(random(`${k}-dl`) * 8);
      return { i, src, sizePx, x, y, z, baseRot, phase, rollDir, hopPower, delay };
    });
  }, [cluster, seedBase]);

  return (
    <group>
      {items.map((it) => {
        const tex = textures[it.src];
        if (!tex) return null;
        const local = frame - it.delay;
        if (local < 0) return null;

        const steppedLocal = quantize12fps(local, fps);
        const enterSpr = spring({
          frame: steppedLocal,
          fps,
          config: { damping: 14, stiffness: 220, mass: 0.6 },
        });

        // Continuous 12fps tactile stop-motion life (gentle wiggle/roll/breathe)
        const wobbleX = Math.sin(step * 0.55 + it.phase) * 0.035 * live;
        const wobbleY = Math.abs(Math.sin(step * 0.45 + it.phase)) * 0.028 * live;
        const wobbleRot = Math.sin(step * 0.6 + it.phase) * 5.2 * live;

        // Impact shockwave reaction (hop + roll shift + spin settle)
        let shockY = 0;
        let shockX = 0;
        let shockRot = 0;
        if (cluster.impactFrame !== undefined && frame >= cluster.impactFrame) {
          const dt = quantize12fps(frame - cluster.impactFrame, fps) / Math.max(1, fps);
          // Damped double-hop over ~1.1s
          const decay = Math.exp(-dt * 3.1);
          shockY = Math.abs(Math.sin(dt * 11.5 + it.phase * 0.3)) * 0.24 * it.hopPower * decay;
          const rollT = Math.min(1, dt / 0.85);
          shockX = it.rollDir * 0.16 * it.hopPower * (1 - Math.pow(1 - rollT, 2));
          shockRot = it.rollDir * 24 * it.hopPower * (1 - Math.pow(1 - rollT, 2));
        }

        const img = tex.image as HTMLImageElement | undefined;
        const asp = img && img.height ? img.width / img.height : 1;
        const box = it.sizePx / PX_PER_UNIT;
        const pw = asp >= 1 ? box : box * asp;
        const ph = asp >= 1 ? box / asp : box;

        const wx = pxToWorldX(it.x) + wobbleX + shockX;
        const wy = pxToWorldY(it.y) + wobbleY + shockY;
        const rotZ = -((it.baseRot + wobbleRot + shockRot) * Math.PI) / 180;
        const s = interpolate(enterSpr, [0, 1], [0.55, 1.0]);

        return (
          <mesh
            key={`${cluster.id}-${it.i}`}
            position={[wx, wy, it.z]}
            rotation={[0, 0, rotZ]}
            scale={[s, s, 1]}
            castShadow
            receiveShadow
            customDepthMaterial={depthMats[it.src]}
          >
            <planeGeometry args={[pw, ph]} />
            <meshStandardMaterial map={tex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Deterministic 2D physics spill emitter quantized to 12fps stop-motion:
 * simulates gravity, horizontal burst, floor bounce + piling height, wall bounce & spin
 * so 35-50 coins, receipts, banknotes & crumpled papers cascade naturally out of drawers.
 */
const PhysicsSpill3D: React.FC<{
  spill: DioramaPhysicsSpill;
  textures: Record<string, THREE.Texture>;
  depthMats: Record<string, THREE.MeshDepthMaterial>;
}> = ({ spill, textures, depthMats }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const step = useStep(12);
  const seedBase = spill.seed ?? 303;
  const gravity = spill.gravity ?? 980;
  const floorBase = spill.floorYPx ?? 915;
  const maxX = spill.maxXPx ?? 1720;
  const startF = spill.startFrame ?? 4;
  const emitDur = Math.max(1, spill.emitDurationFrames ?? 75);

  const bodies = useMemo(() => {
    return Array.from({ length: spill.count }, (_, i) => {
      const k = `${spill.id}-${seedBase}-${i}`;
      const src = spill.srcs[i % spill.srcs.length];
      const spawnFrame = startF + Math.floor((i / Math.max(1, spill.count)) * emitDur);
      const x0 = spill.originX + (random(`${k}-ox`) - 0.5) * (spill.spreadX ?? 160);
      const y0 = spill.originY + (random(`${k}-oy`) - 0.5) * (spill.spreadY ?? 260);
      const vx = spill.vxRange[0] + random(`${k}-vx`) * (spill.vxRange[1] - spill.vxRange[0]);
      const vy = spill.vyRange[0] + random(`${k}-vy`) * (spill.vyRange[1] - spill.vyRange[0]);
      const sizePx = spill.sizeRange[0] + Math.pow(random(`${k}-sz`), 1.15) * (spill.sizeRange[1] - spill.sizeRange[0]);
      const rot0 = (random(`${k}-r0`) - 0.5) * 140;
      const rotSpeed = (random(`${k}-rs`) - 0.5) * 260; // deg/sec
      // Each body settles at a slightly staggered Y so they stack into a rich organic pile!
      const settleFloorY = floorBase - random(`${k}-fl`) * 320;
      const zMin = spill.zRange?.[0] ?? 0.15;
      const zMax = spill.zRange?.[1] ?? 0.95;
      const z = zMin + (i / Math.max(1, spill.count)) * (zMax - zMin);
      const restitution = 0.24 + random(`${k}-re`) * 0.22;
      return { i, src, spawnFrame, x0, y0, vx, vy, sizePx, rot0, rotSpeed, settleFloorY, z, restitution };
    });
  }, [spill, seedBase, floorBase, startF, emitDur]);

  return (
    <group>
      {bodies.map((b) => {
        const tex = textures[b.src];
        if (!tex) return null;
        const localFrame = frame - b.spawnFrame;
        if (localFrame < 0) return null;

        // Quantize simulation time to 12fps stop-motion
        const qSec = quantize12fps(localFrame, fps) / Math.max(1, fps);
        const dtStep = 1 / 24;
        const nSteps = Math.min(180, Math.floor(qSec / dtStep));

        // Deterministic fixed-step Euler integration with bounce & floor friction
        let x = b.x0;
        let y = b.y0;
        let vx = b.vx;
        let vy = b.vy;
        let rot = b.rot0;
        let omega = b.rotSpeed;

        for (let s = 0; s < nSteps; s++) {
          vy += gravity * dtStep;
          x += vx * dtStep;
          y += vy * dtStep;
          rot += omega * dtStep;

          if (y >= b.settleFloorY) {
            y = b.settleFloorY;
            if (Math.abs(vy) > 55) {
              vy = -vy * b.restitution;
              vx *= 0.72;
              omega *= 0.65;
            } else {
              vy = 0;
              vx *= 0.84;
              omega *= 0.78;
            }
          }
          if (x > maxX) {
            x = maxX;
            vx = -Math.abs(vx) * 0.45;
          }
        }

        // Subtle 12fps paper boil once settled
        const jx = (random(`${spill.id}-jx-${b.i}-${step}`) - 0.5) * 0.015;
        const jy = (random(`${spill.id}-jy-${b.i}-${step}`) - 0.5) * 0.015;
        const popScale = interpolate(localFrame, [0, 3], [0.45, 1.0], { extrapolateRight: "clamp" });

        const img = tex.image as HTMLImageElement | undefined;
        const asp = img && img.height ? img.width / img.height : 1;
        const box = b.sizePx / PX_PER_UNIT;
        const pw = asp >= 1 ? box : box * asp;
        const ph = asp >= 1 ? box / asp : box;

        return (
          <mesh
            key={`${spill.id}-${b.i}`}
            position={[pxToWorldX(x) + jx, pxToWorldY(y) + jy, b.z]}
            rotation={[0, 0, -(rot * Math.PI) / 180]}
            scale={[popScale, popScale, 1]}
            castShadow
            receiveShadow
            customDepthMaterial={depthMats[b.src]}
          >
            <planeGeometry args={[pw, ph]} />
            <meshStandardMaterial map={tex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Sequential 1->2->3->4 rising/stacking build (cardboard bars, coin towers, buildings).
 */
const StackBuild3D: React.FC<{
  build: DioramaStackBuild;
  textures: Record<string, THREE.Texture>;
  depthMats: Record<string, THREE.MeshDepthMaterial>;
}> = ({ build, textures, depthMats }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const baseStart = build.startFrame ?? 12;
  const stagger = build.staggerFrames ?? 9;
  const risePx = build.risePx ?? 140;

  return (
    <group>
      {build.items.map((item, idx) => {
        const tex = textures[item.src];
        if (!tex) return null;
        const local = frame - (baseStart + idx * stagger);
        if (local < 0) return null;
        const stepped = quantize12fps(local, fps);
        const u = Math.min(1, stepped / 10);
        const e = evalMoveEasing(u, "overshoot");
        const curY = item.y + (1 - e) * risePx;
        const scaleY = interpolate(Math.min(1, u * 1.15), [0, 1], [0.25, 1.0]);
        const imgW = (tex.image as HTMLImageElement | undefined)?.width || 1;
        const imgH = (tex.image as HTMLImageElement | undefined)?.height || 1;
        const asp = imgW / Math.max(1, imgH);
        const boxW = (item.width ?? 220) / PX_PER_UNIT;
        const boxH = (item.height ?? 260) / PX_PER_UNIT;
        const pw = boxW / asp > boxH ? boxH * asp : boxW;
        const ph = boxW / asp > boxH ? boxH : boxW / asp;

        return (
          <mesh
            key={`${build.id}-${idx}`}
            position={[pxToWorldX(item.x), pxToWorldY(curY), item.z3d ?? 0.25 + idx * 0.04]}
            rotation={[0, 0, -((item.rotate ?? 0) * Math.PI) / 180]}
            scale={[1, scaleY, 1]}
            castShadow
            receiveShadow
            customDepthMaterial={depthMats[item.src]}
          >
            <planeGeometry args={[pw, ph]} />
            <meshStandardMaterial map={tex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * 12fps stop-motion parabolic transfer (cash, cards, cups, documents flowing from A to B).
 */
const ArcTransfer3D: React.FC<{
  transfer: DioramaArcTransfer;
  textures: Record<string, THREE.Texture>;
  depthMats: Record<string, THREE.MeshDepthMaterial>;
}> = ({ transfer, textures, depthMats }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tex = textures[transfer.src];
  if (!tex) return null;

  const count = Math.max(1, transfer.count ?? 4);
  const startF = transfer.startFrame ?? 15;
  const stagger = transfer.staggerFrames ?? 10;
  const travel = Math.max(8, transfer.travelFrames ?? 24);
  const arcH = transfer.arcHeightPx ?? 170;
  const sizeBox = (transfer.sizePx ?? 140) / PX_PER_UNIT;
  const imgW = (tex.image as HTMLImageElement | undefined)?.width || 1;
  const imgH = (tex.image as HTMLImageElement | undefined)?.height || 1;
  const asp = imgW / Math.max(1, imgH);
  const pw = asp >= 1 ? sizeBox : sizeBox * asp;
  const ph = asp >= 1 ? sizeBox / asp : sizeBox;

  return (
    <group>
      {Array.from({ length: count }).map((_, idx) => {
        const local = frame - (startF + idx * stagger);
        if (local < 0) return null;
        if (transfer.fadeOutAtEnd && local > travel + 6) return null;
        const stepped = quantize12fps(local, fps);
        const u = Math.max(0, Math.min(1, stepped / travel));
        const x = interpolate(u, [0, 1], [transfer.fromX, transfer.toX]);
        const y = interpolate(u, [0, 1], [transfer.fromY, transfer.toY]) - Math.sin(u * Math.PI) * arcH;
        const rot = ((u - 0.5) * 32 + idx * 7) * (Math.PI / 180);
        const endScale =
          transfer.fadeOutAtEnd && local > travel
            ? interpolate(local - travel, [0, 6], [1, 0], { extrapolateRight: "clamp" })
            : 1;
        if (endScale <= 0.02) return null;
        return (
          <mesh
            key={`${transfer.id}-${idx}`}
            position={[pxToWorldX(x), pxToWorldY(y), (transfer.z3d ?? 0.55) + idx * 0.02]}
            rotation={[0, 0, -rot]}
            scale={[endScale, endScale, 1]}
            castShadow
            receiveShadow
            customDepthMaterial={depthMats[transfer.src]}
          >
            <planeGeometry args={[pw, ph]} />
            <meshStandardMaterial map={tex} transparent alphaTest={0.45} roughness={0.92} side={THREE.DoubleSide} />
          </mesh>
        );
      })}
    </group>
  );
};

/**
 * Sweeping studio spotlight that moves to highlight a key narrative object on beat.
 */
const SpotlightReveal3D: React.FC<{ reveal: DioramaSpotlightReveal }> = ({ reveal }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const startF = reveal.startFrame ?? 18;
  const dur = Math.max(6, reveal.durationFrames ?? 20);
  const stepped = quantize12fps(Math.max(0, frame - startF), fps);
  const u = Math.max(0, Math.min(1, stepped / dur));
  const e = evalMoveEasing(u, "cubic");
  const curX = interpolate(e, [0, 1], [reveal.fromX ?? 960, reveal.targetX]);
  const curY = interpolate(e, [0, 1], [reveal.fromY ?? 240, reveal.targetY]);
  const intensity = (reveal.intensity ?? 24) * interpolate(Math.min(1, u * 1.5), [0, 1], [0.25, 1.0]);

  return (
    <pointLight
      position={[pxToWorldX(curX), pxToWorldY(curY), 2.8]}
      intensity={intensity}
      distance={11}
      color={reveal.color ?? "#FFE08A"}
    />
  );
};

export interface DioramaStage3DProps {
  layers: DioramaLayer[];
  scaleRig?: DioramaScaleRig;
  scatterClusters?: DioramaScatterCluster[];
  physicsSpills?: DioramaPhysicsSpill[];
  stackBuilds?: DioramaStackBuild[];
  arcTransfers?: DioramaArcTransfer[];
  spotlightReveal?: DioramaSpotlightReveal;
  lightingPreset?: "warm-theater" | "moody-studio" | "topdown-desk" | "night-lamp";
  floorY?: number;
  backWallZ?: number;
  camProgress: number;
  panX: number;
  panY: number;
  zoomTo: number;
}

const Stage3DContents: React.FC<DioramaStage3DProps> = ({
  layers,
  scaleRig,
  scatterClusters,
  physicsSpills,
  stackBuilds,
  arcTransfers,
  spotlightReveal,
  lightingPreset = "warm-theater",
  floorY = -2.35,
  backWallZ = -1.65,
  camProgress,
  panX,
  panY,
  zoomTo,
}) => {
  const allSrcs = useMemo(() => {
    const list = layers.map((l) => l.src);
    if (scaleRig) {
      list.push(scaleRig.baseSrc, scaleRig.beamSrc, scaleRig.panSrc);
      scaleRig.leftItems?.forEach((i) => list.push(i.src));
      scaleRig.rightItems?.forEach((i) => list.push(i.src));
    }
    scatterClusters?.forEach((c) => list.push(...c.srcs));
    physicsSpills?.forEach((p) => list.push(...p.srcs));
    stackBuilds?.forEach((b) => b.items.forEach((i) => list.push(i.src)));
    arcTransfers?.forEach((a) => list.push(a.src));
    return list;
  }, [layers, scaleRig, scatterClusters, physicsSpills, stackBuilds, arcTransfers]);

  const textures = useLoadedTextures(allSrcs);
  const depthMats = useDepthMaterials(textures);

  // Subtle 3D multiplane camera drift
  const camX = (panX / PX_PER_UNIT) * (camProgress - 0.5) * 0.45;
  const camY = -(panY / PX_PER_UNIT) * (camProgress - 0.5) * 0.45;
  const camZOffset = (zoomTo - 1) * camProgress * 4.5;

  const isNight = lightingPreset === "night-lamp";
  const isMoody = lightingPreset === "moody-studio";
  const isTopdown = lightingPreset === "topdown-desk";

  return (
    <>
      {/* Warm handcrafted studio lighting rig */}
      <ambientLight intensity={isNight ? 0.58 : isMoody ? 0.65 : 0.88} color={isNight ? "#D6DEEE" : "#FFF6E5"} />
      <directionalLight
        position={isTopdown ? [1.2, 3.2, 8.5] : isNight ? [3.6, 4.8, 5.2] : [-1.8, 5.4, 5.8]}
        intensity={isNight ? 1.55 : isMoody ? 1.75 : 1.45}
        color={isNight ? "#FFD48A" : "#FFF1D0"}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
        shadow-camera-near={1}
        shadow-camera-far={22}
        shadow-bias={-0.0005}
      />
      {/* Warm fill rim from opposite side */}
      <pointLight
        position={isNight ? [2.8, 0.8, 2.2] : [4.2, 2.4, 3.5]}
        intensity={isNight ? 18 : 6}
        distance={14}
        color={isNight ? "#FFCE5C" : "#FFE6B8"}
      />

      {/* Scene group shifted slightly for smooth 3D multiplane parallax */}
      <group position={[-camX, -camY, camZOffset]}>
        {/* Transparent shadow-catching stage floor */}
        {!isTopdown && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, floorY, 0]} receiveShadow>
            <planeGeometry args={[18, 12]} />
            <shadowMaterial transparent opacity={isNight ? 0.52 : 0.42} />
          </mesh>
        )}

        {/* Transparent shadow-catching back wall */}
        <mesh position={[0, 0, backWallZ]} receiveShadow>
          <planeGeometry args={[18, 11]} />
          <shadowMaterial transparent opacity={isTopdown ? 0.44 : 0.28} />
        </mesh>

        {/* Articulated 3D balance scale rig (if present) */}
        {scaleRig && <BalanceScaleRig3D rig={scaleRig} textures={textures} />}

        {/* Dense live-animated ground/tabletop scatter clusters */}
        {scatterClusters?.map((cluster) => (
          <ScatterCluster3D key={cluster.id} cluster={cluster} textures={textures} depthMats={depthMats} />
        ))}

        {/* Deterministic 2D physics spill emitters (cascading coins, receipts, papers) */}
        {physicsSpills?.map((spill) => (
          <PhysicsSpill3D key={spill.id} spill={spill} textures={textures} depthMats={depthMats} />
        ))}

        {/* Sequential rising/stacking builds (bars, coins, buildings) */}
        {stackBuilds?.map((build) => (
          <StackBuild3D key={build.id} build={build} textures={textures} depthMats={depthMats} />
        ))}

        {/* 12fps parabolic item transfers (money, cards, cups) */}
        {arcTransfers?.map((tr) => (
          <ArcTransfer3D key={tr.id} transfer={tr} textures={textures} depthMats={depthMats} />
        ))}

        {/* Sweeping studio spotlight highlight */}
        {spotlightReveal && <SpotlightReveal3D reveal={spotlightReveal} />}

        {/* 3D shadow-casting paper cutout standees */}
        {layers.map((layer) => (
          <PaperStandee3D key={layer.id} layer={layer} texture={textures[layer.src]} />
        ))}
      </group>
    </>
  );
};

export const DioramaStage3D: React.FC<DioramaStage3DProps> = (props) => {
  const { width, height } = useVideoConfig();

  return (
    <ThreeCanvas
      width={width}
      height={height}
      shadows="percentage"
      camera={{ fov: 30, position: [0, 0, CAM_Z], near: 0.1, far: 60 }}
      gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 15,
      }}
    >
      <Stage3DContents {...props} />
    </ThreeCanvas>
  );
};

