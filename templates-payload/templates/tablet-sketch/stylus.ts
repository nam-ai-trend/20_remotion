import { clamp, lerp } from "./math";
import type { StylusSkinId, Vec2 } from "./types";

export interface StylusPose {
  /** Screen-space tip position [x, y] */
  tip: Vec2;
  /** 0 = touching glass/paper, 1 = lifted high */
  lift: number;
  /** Horizontal lean velocity hint (-1..1) */
  lean: number;
  /** Active ink/colour hex (updates tip/ring tint) */
  activeColor: string;
  /** Whether currently painting a thick colour blob (vs drawing a crisp line) */
  isColoring: boolean;
}

const makePolygonPath = (ctx: CanvasRenderingContext2D, pts: Vec2[]) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
};

/**
 * Draw an upgraded, cylinder-shaded stylus/pencil with contact shadow,
 * lift-aware soft drop shadow, dynamic tilt, and active-colour indicator.
 */
export const drawUpgradedStylus = (
  ctx: CanvasRenderingContext2D,
  pose: StylusPose,
  skin: StylusSkinId = "apple-stylus"
): void => {
  const [tx, ty] = pose.tip;
  const lift = clamp(pose.lift);
  // Base ergonomic angle (~52 deg down-right from tip) + subtle lean
  const baseAngle = 0.91 + clamp(pose.lean, -1, 1) * 0.085 - (pose.isColoring ? 0.05 : 0);
  const scale = 1 + lift * 0.048;

  const length = 640;
  const radius = skin === "wood-pencil" ? 11.5 : skin === "brass-drafting" ? 11 : 12.2;

  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(scale, scale);

  // 1. Contact ambient occlusion right under the nib when touching the paper
  if (lift < 0.35) {
    const contactAlpha = (1 - lift / 0.35) * 0.28;
    ctx.save();
    ctx.translate(1.5, 2.0);
    const ao = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 11);
    ao.addColorStop(0, `rgba(34, 26, 20, ${contactAlpha.toFixed(3)})`);
    ao.addColorStop(1, "rgba(34, 26, 20, 0)");
    ctx.fillStyle = ao;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Lift-aware soft directional cast shadow (light coming from top-left)
  ctx.save();
  ctx.rotate(baseAngle);
  const shOffX = 4 + lift * 32;
  const shOffY = 5 + lift * 22;
  const shBlur = 3 + lift * 18;
  const shAlpha = lerp(0.19, 0.075, lift);
  ctx.globalCompositeOperation = "multiply";
  ctx.shadowColor = `rgba(52, 42, 32, ${shAlpha.toFixed(3)})`;
  ctx.shadowBlur = shBlur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // Slightly fanned tapered shadow (tail sits higher off the page)
  const shPts: Vec2[] = [
    [shOffX * 0.45, shOffY * 0.45],
    [16 + shOffX * 0.65, -3 + shOffY * 0.65],
    [52 + shOffX, -radius * 0.92 + shOffY],
    [length + shOffX + 26, -radius * 0.7 + shOffY + 24],
    [length + shOffX + 26, radius * 1.15 + shOffY + 24],
    [52 + shOffX, radius * 0.98 + shOffY],
    [16 + shOffX * 0.65, 3 + shOffY * 0.65],
  ];
  ctx.fillStyle = `rgba(58, 46, 35, ${(shAlpha * 0.95).toFixed(3)})`;
  makePolygonPath(ctx, shPts);
  ctx.fill();
  ctx.restore();

  // 3. Draw the stylus body aligned along +X axis (tip at 0,0)
  ctx.save();
  ctx.rotate(baseAngle);

  if (skin === "apple-stylus") {
    drawAppleStylusBody(ctx, length, radius, pose.activeColor, pose.isColoring);
  } else if (skin === "brass-drafting") {
    drawBrassDraftingBody(ctx, length, radius, pose.activeColor);
  } else {
    drawWoodPencilBody(ctx, length, radius, pose.activeColor);
  }

  ctx.restore();
  ctx.restore();
};

const drawAppleStylusBody = (
  ctx: CanvasRenderingContext2D,
  L: number,
  r: number,
  activeColor: string,
  isColoring: boolean
): void => {
  // Cone & barrel silhouette
  const bodyPts: Vec2[] = [
    [11, -2.2],
    [48, -r],
    [L, -r],
    [L + 10, -r * 0.65],
    [L + 10, r * 0.65],
    [L, r],
    [48, r],
    [11, 2.2],
  ];

  // Matte ceramic white cylindrical gradient (top-left key light)
  const barrelGrad = ctx.createLinearGradient(0, -r, 0, r);
  barrelGrad.addColorStop(0.0, "#EBE8E2");
  barrelGrad.addColorStop(0.18, "#FFFFFF");
  barrelGrad.addColorStop(0.36, "#FCFBF8");
  barrelGrad.addColorStop(0.68, "#E9E5DC");
  barrelGrad.addColorStop(0.88, "#D4CEC2");
  barrelGrad.addColorStop(1.0, "#E2DDD3");

  ctx.fillStyle = barrelGrad;
  makePolygonPath(ctx, bodyPts);
  ctx.fill();

  // Crisp subtle specular edge along the flat magnetic facet (upper third)
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.fillRect(54, -r * 0.62, L - 60, 2.4);

  // Tip cone subtle cool-grey transition
  const coneGrad = ctx.createLinearGradient(0, -r, 0, r);
  coneGrad.addColorStop(0, "#E3DFD8");
  coneGrad.addColorStop(0.28, "#F8F6F2");
  coneGrad.addColorStop(0.75, "#D9D3C8");
  coneGrad.addColorStop(1, "#C8C1B4");
  ctx.fillStyle = coneGrad;
  makePolygonPath(ctx, [
    [11, -2.2],
    [48, -r],
    [48, r],
    [11, 2.2],
  ]);
  ctx.fill();

  // Fine seam ring between replaceable tip and barrel (x = 48)
  ctx.strokeStyle = "rgba(110, 102, 92, 0.35)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(48, -r);
  ctx.lineTo(48, r);
  ctx.stroke();

  // Active-colour LED / anodized accent band (x = 92..100)
  const bandGrad = ctx.createLinearGradient(0, -r, 0, r);
  bandGrad.addColorStop(0, "rgba(0,0,0,0.18)");
  bandGrad.addColorStop(0.28, "rgba(255,255,255,0.42)");
  bandGrad.addColorStop(0.72, "rgba(0,0,0,0.08)");
  bandGrad.addColorStop(1, "rgba(0,0,0,0.22)");

  // Subtle brushed aluminum bezel framing the colour ring
  ctx.fillStyle = "#C5C2BC";
  ctx.fillRect(90, -r, 12, r * 2);
  ctx.fillStyle = activeColor;
  ctx.globalAlpha = isColoring ? 0.92 : 0.72;
  ctx.fillRect(92.5, -r, 7, r * 2);
  ctx.globalAlpha = 1;
  ctx.fillStyle = bandGrad;
  ctx.fillRect(90, -r, 12, r * 2);

  // Subtle secondary silver collar near grip (x = 148)
  ctx.fillStyle = "#B8B4AD";
  ctx.fillRect(148, -r, 2.5, r * 2);

  // Precision active nib (0..12) — slightly softer/rounded when colouring
  const nibGrad = ctx.createLinearGradient(0, -3, 0, 3);
  nibGrad.addColorStop(0, "#4B453F");
  nibGrad.addColorStop(0.35, activeColor);
  nibGrad.addColorStop(1, "#1D1B19");
  ctx.fillStyle = nibGrad;
  makePolygonPath(ctx, [
    [0, 0],
    [12, -2.4],
    [12, 2.4],
  ]);
  ctx.fill();

  // Crisp 1px outer contour for clean separation on bright cream paper
  ctx.strokeStyle = "rgba(92, 84, 74, 0.34)";
  ctx.lineWidth = 1.05;
  ctx.lineJoin = "round";
  makePolygonPath(ctx, [
    [0, 0],
    [12, -2.4],
    [48, -r],
    [L, -r],
    [L + 10, -r * 0.65],
    [L + 10, r * 0.65],
    [L, r],
    [48, r],
    [12, 2.4],
  ]);
  ctx.stroke();
};

const drawBrassDraftingBody = (
  ctx: CanvasRenderingContext2D,
  L: number,
  r: number,
  activeColor: string
): void => {
  // Matte charcoal barrel
  const barrelGrad = ctx.createLinearGradient(0, -r, 0, r);
  barrelGrad.addColorStop(0, "#2A2E34");
  barrelGrad.addColorStop(0.24, "#4A5058");
  barrelGrad.addColorStop(0.55, "#23272C");
  barrelGrad.addColorStop(0.85, "#15181C");
  barrelGrad.addColorStop(1, "#2A2E34");
  ctx.fillStyle = barrelGrad;
  ctx.fillRect(54, -r, L - 54, r * 2);

  // Brass cone (14..54)
  const brassGrad = ctx.createLinearGradient(0, -r, 0, r);
  brassGrad.addColorStop(0, "#9E7B3A");
  brassGrad.addColorStop(0.28, "#F2D78C");
  brassGrad.addColorStop(0.55, "#C79F4D");
  brassGrad.addColorStop(0.86, "#7A5B24");
  brassGrad.addColorStop(1, "#B0893E");
  ctx.fillStyle = brassGrad;
  makePolygonPath(ctx, [
    [14, -2.2],
    [54, -r],
    [54, r],
    [14, 2.2],
  ]);
  ctx.fill();

  // Knurled grip (58..136)
  ctx.save();
  ctx.beginPath();
  ctx.rect(58, -r, 78, r * 2);
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1;
  for (let x = 50; x < 148; x += 4.5) {
    ctx.beginPath();
    ctx.moveTo(x, -r);
    ctx.lineTo(x + 14, r);
    ctx.moveTo(x + 14, -r);
    ctx.lineTo(x, r);
    ctx.stroke();
  }
  ctx.restore();

  // Brass accent ring + colour window (142..152)
  ctx.fillStyle = brassGrad;
  ctx.fillRect(140, -r, 14, r * 2);
  ctx.fillStyle = activeColor;
  ctx.fillRect(144, -r + 1, 6, r * 2 - 2);

  // Fine steel needle sleeve (3..14) + lead (0..3)
  ctx.fillStyle = "#CFD4DA";
  ctx.fillRect(3, -1.3, 11, 2.6);
  ctx.fillStyle = activeColor;
  makePolygonPath(ctx, [
    [0, 0],
    [4, -1.2],
    [4, 1.2],
  ]);
  ctx.fill();
};

const drawWoodPencilBody = (
  ctx: CanvasRenderingContext2D,
  L: number,
  r: number,
  activeColor: string
): void => {
  // Hexagonal 3-facet lacquered barrel (warm sage/olive-charcoal editorial tone)
  ctx.fillStyle = "#5B6E61"; // top lit facet
  ctx.fillRect(58, -r, L - 58, r * 0.62);
  ctx.fillStyle = "#3E4F44"; // middle facet
  ctx.fillRect(58, -r * 0.38, L - 58, r * 0.78);
  ctx.fillStyle = "#2A362E"; // bottom shadow facet
  ctx.fillRect(58, r * 0.4, L - 58, r * 0.6);

  // Gold foil trim band
  ctx.fillStyle = "#D8B363";
  ctx.fillRect(58, -r, 3, r * 2);

  // Sharpened cedar wood cone (16..58)
  const woodGrad = ctx.createLinearGradient(0, -r, 0, r);
  woodGrad.addColorStop(0, "#E7C8A0");
  woodGrad.addColorStop(0.4, "#F3DEC0");
  woodGrad.addColorStop(0.85, "#C79E70");
  woodGrad.addColorStop(1, "#B58A5B");
  ctx.fillStyle = woodGrad;
  makePolygonPath(ctx, [
    [16, -3.1],
    [58, -r],
    [62, -r * 0.38],
    [58, r * 0.4],
    [58, r],
    [16, 3.1],
  ]);
  ctx.fill();

  // Coloured/graphite core tip (0..16)
  ctx.fillStyle = activeColor;
  makePolygonPath(ctx, [
    [0, 0],
    [17, -3.2],
    [17, 3.2],
  ]);
  ctx.fill();
};

