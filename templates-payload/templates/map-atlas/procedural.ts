import type { LonLat, TerrainPackageMeta, TerrainRegionMeta } from "./types";
import { clamp, EARTH_RADIUS_KM } from "./math";

export interface RegionBuffers {
  meta: TerrainRegionMeta;
  height: Float32Array;
  albedo: Uint8Array; // RGBA, texW * texH
  albedoW: number;
  albedoH: number;
  shadow: Uint8Array; // R, gridW * gridH
  coast: Uint8Array; // RGBA, gridW * gridH
}

export interface WorldBuffers {
  width: number;
  height: number;
  albedo: Uint8Array; // RGBA
  mask: Uint8Array; // RGBA
}

export interface LoadedTerrainData {
  meta: TerrainPackageMeta;
  fine: RegionBuffers;
  wide?: RegionBuffers;
  world?: WorldBuffers;
}

// Fast deterministic 2D value noise + fBM
const hash2 = (ix: number, iy: number): number => {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const noise2 = (x: number, y: number): number => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
};

const fbm = (x: number, y: number, octaves = 4): number => {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.5;
  }
  return v;
};

const ridged = (x: number, y: number, octaves = 4): number => {
  let v = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2(x * freq, y * freq) * 2 - 1);
    v += amp * n * n;
    freq *= 2.08;
    amp *= 0.48;
  }
  return v;
};

/** Signed distance in degrees to a closed 2D polygon (negative = inside) */
const polySdf = (px: number, py: number, poly: LonLat[]): number => {
  let minDistSq = Infinity;
  let inside = false;
  const n = poly.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = poly[j][0];
    const ay = poly[j][1];
    const bx = poly[i][0];
    const by = poly[i][1];
    if ((ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay + 1e-12) + ax) {
      inside = !inside;
    }
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1);
    const cx = px - (ax + t * dx);
    const cy = py - (ay + t * dy);
    const dSq = cx * cx + cy * cy;
    if (dSq < minDistSq) minDistSq = dSq;
  }
  const d = Math.sqrt(minDistSq);
  return inside ? -d : d;
};

/** Approximate distance from point to a polyline (for mountain spines) */
const spineDist = (px: number, py: number, pts: LonLat[]): number => {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy + 1e-12), 0, 1);
    const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
    if (d < best) best = d;
  }
  return best;
};

// Simplified geographic silhouettes for Southeast Asia / Strait of Malacca (procedural mode)
const SUMATRA: LonLat[] = [
  [95.3, 5.5], [96.6, 5.2], [97.9, 4.9], [98.7, 3.8], [99.8, 3.0],
  [100.7, 2.2], [101.6, 1.7], [102.7, 0.9], [103.5, 0.1], [104.2, -1.0],
  [105.0, -2.0], [105.8, -3.5], [105.9, -5.8], [104.5, -5.9], [103.3, -4.7],
  [102.1, -3.6], [100.9, -2.2], [100.0, -0.7], [99.1, 0.8], [98.0, 2.2],
  [96.6, 3.7], [95.4, 4.9],
];

const MALAY_PENINSULA: LonLat[] = [
  [98.4, 10.5], [99.6, 9.2], [100.5, 7.2], [101.8, 6.4], [103.1, 5.2],
  [103.5, 3.8], [103.9, 2.2], [104.2, 1.45], [103.55, 1.38], [102.6, 1.9],
  [101.6, 2.7], [101.2, 3.3], [100.6, 4.3], [100.2, 5.5], [99.6, 6.6],
  [98.9, 7.9], [98.3, 9.1],
];

const SINGAPORE: LonLat[] = [
  [103.62, 1.32], [103.82, 1.44], [104.04, 1.36], [103.88, 1.24], [103.68, 1.25],
];

const BATAM_BINTAN: LonLat[] = [
  [103.88, 1.16], [104.18, 1.18], [104.62, 1.16], [104.68, 0.86], [104.15, 0.82], [103.86, 0.96],
];

const BANGKA: LonLat[] = [
  [105.1, -2.0], [105.9, -1.6], [106.7, -2.7], [106.2, -3.1], [105.5, -2.5],
];

const JAVA: LonLat[] = [
  [105.3, -6.7], [106.8, -6.0], [109.2, -6.8], [112.5, -7.1], [114.5, -8.0],
  [114.2, -8.8], [110.5, -8.1], [107.2, -7.6], [105.2, -6.9],
];

const BORNEO: LonLat[] = [
  [109.1, 1.5], [110.8, 1.8], [112.8, 3.0], [115.2, 5.0], [117.5, 6.8],
  [118.9, 4.5], [117.8, 0.5], [116.4, -3.5], [114.2, -3.8], [111.5, -3.4],
  [109.8, -1.8], [108.9, 0.4],
];

const INDOCHINA: LonLat[] = [
  [97.5, 16.5], [106.0, 16.5], [108.8, 13.5], [105.2, 9.2], [103.0, 11.2],
  [100.4, 13.3], [99.7, 11.0], [98.4, 10.2], [97.4, 13.8],
];

const BUKIT_BARISAN: LonLat[] = [
  [96.2, 4.9], [97.8, 3.6], [99.2, 2.0], [100.3, 0.1], [101.6, -1.8], [103.2, -3.8], [104.8, -5.2],
];

const TITIWANGSA: LonLat[] = [
  [101.0, 6.1], [101.4, 4.9], [101.8, 3.6], [102.3, 2.6],
];

const sampleMalaccaElevM = (lon: number, lat: number): number => {
  const warpX = (fbm(lon * 0.9 + 11.2, lat * 0.9 - 3.4, 3) - 0.5) * 0.42;
  const warpY = (fbm(lon * 0.9 - 7.1, lat * 0.9 + 8.6, 3) - 0.5) * 0.42;
  const wx = lon + warpX;
  const wy = lat + warpY;

  const dSum = polySdf(wx, wy, SUMATRA);
  const dMal = polySdf(wx, wy, MALAY_PENINSULA);
  const dSg = polySdf(lon, lat, SINGAPORE);
  const dBat = polySdf(lon, lat, BATAM_BINTAN);
  const dBnk = polySdf(wx, wy, BANGKA);
  const dJav = polySdf(wx, wy, JAVA);
  const dBor = polySdf(wx, wy, BORNEO);
  const dInd = polySdf(wx, wy, INDOCHINA);

  const d = Math.min(dSum, dMal, dSg, dBat, dBnk, dJav, dBor, dInd);
  const micro = (fbm(lon * 4.2, lat * 4.2, 3) - 0.5) * 0.08;
  const sd = d + micro;

  if (sd < 0) {
    // Land: base rise from coast + dramatic mountain spines
    const inland = -sd;
    const base = Math.min(1, inland / 0.85) * 320 + fbm(lon * 1.8, lat * 1.8, 4) * 260;
    const dBarisan = spineDist(lon, lat, BUKIT_BARISAN);
    const barisan = Math.exp(-(dBarisan * dBarisan) / 0.34) * (1550 + ridged(lon * 2.5, lat * 2.5, 4) * 1650);
    const dTiti = spineDist(lon, lat, TITIWANGSA);
    const titi = Math.exp(-(dTiti * dTiti) / 0.24) * (950 + ridged(lon * 2.8, lat * 2.8, 4) * 1100);
    const mask = clamp(inland / 0.22, 0, 1);
    return Math.max(4, (base + (barisan + titi) * mask));
  }

  // Sea: shallow Sunda Shelf / Malacca Strait (20-85m), deep Indian Ocean SW of Sumatra (1500-4200m)
  const isSundaShelf = lon > 99.5 && lat > -5.5 && lat < 7.0 && dSum > 0 && dMal > 0;
  const isIndianOcean = lon < 103.5 && (lat - (5.8 - (lon - 95.0) * 1.12)) < -0.5;
  const shelfDepth = -18 - Math.min(sd, 2.5) * 28 - fbm(lon * 2.1, lat * 2.1, 3) * 18;
  if (isIndianOcean) {
    const off = clamp(-((lat - (5.8 - (lon - 95.0) * 1.12)) + 0.5) / 3.8, 0, 1);
    return shelfDepth - off * off * 3600;
  }
  if (isSundaShelf) {
    return shelfDepth;
  }
  // Andaman Sea / South China Sea intermediate
  return shelfDepth - clamp((sd - 0.6) / 3.2, 0, 1) * 1450;
};

const sampleGenericElevM = (lon: number, lat: number): number => {
  const n = fbm(lon * 0.45 + 3.1, lat * 0.45 - 1.7, 5);
  const r = ridged(lon * 0.9, lat * 0.9, 4);
  if (n > 0.5) {
    return (n - 0.5) * 2800 + r * 900;
  }
  return (n - 0.5) * 3200;
};

const bakeShadowJs = (height: Float32Array, w: number, h: number, cellM: number): Uint8Array => {
  const out = new Uint8Array(w * h);
  const az = (115 * Math.PI) / 180;
  const ux = Math.sin(az);
  const uy = -Math.cos(az);
  const tanE = Math.tan((19 * Math.PI) / 180);
  const exag = 3.2;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const e0 = Math.max(0, height[y * w + x]) * exag;
      let lit = 1.0;
      for (let i = 1; i <= 24; i++) {
        const dp = Math.pow(i, 1.32) * 1.25;
        const sx = clamp(Math.round(x + ux * dp), 0, w - 1);
        const sy = clamp(Math.round(y + uy * dp), 0, h - 1);
        const es = Math.max(0, height[sy * w + sx]) * exag;
        const dm = dp * cellM;
        const diff = e0 + dm * tanE - es;
        const pen = clamp(0.5 + diff / (dm * tanE * 0.16 + 110), 0.18, 1.0);
        if (pen < lit) lit = pen;
      }
      out[y * w + x] = Math.round(lit * 255);
    }
  }
  return out;
};

const buildProceduralRegion = (
  bbox: [number, number, number, number],
  gridW: number,
  gridH: number,
  preset: "malacca" | "generic"
): RegionBuffers => {
  const [lonMin, latMin, lonMax, latMax] = bbox;
  const height = new Float32Array(gridW * gridH);
  const albedo = new Uint8Array(gridW * gridH * 4);
  const coast = new Uint8Array(gridW * gridH * 4);

  let minElev = Infinity;
  let maxElev = -Infinity;
  const sampler = preset === "malacca" ? sampleMalaccaElevM : sampleGenericElevM;

  for (let y = 0; y < gridH; y++) {
    const v = y / (gridH - 1);
    const lat = latMax - v * (latMax - latMin);
    for (let x = 0; x < gridW; x++) {
      const u = x / (gridW - 1);
      const lon = lonMin + u * (lonMax - lonMin);
      const e = sampler(lon, lat);
      const idx = y * gridW + x;
      height[idx] = e;
      if (e < minElev) minElev = e;
      if (e > maxElev) maxElev = e;

      // Subtle procedural satellite-like albedo texture (RGB)
      const grain = fbm(lon * 7.5, lat * 7.5, 3);
      const p4 = idx * 4;
      if (e > 0) {
        const hi = clamp(e / 2200, 0, 1);
        albedo[p4] = Math.round(48 + hi * 62 + grain * 26);
        albedo[p4 + 1] = Math.round(62 + hi * 54 + grain * 24);
        albedo[p4 + 2] = Math.round(46 + hi * 58 + grain * 18);
      } else {
        albedo[p4] = Math.round(14 + grain * 10);
        albedo[p4 + 1] = Math.round(28 + grain * 14);
        albedo[p4 + 2] = Math.round(40 + grain * 18);
      }
      albedo[p4 + 3] = 255;

      // Coast mask (R=land, G=shallow proximity approx, B=log depth)
      const land = e > 0 ? 1 : 0;
      const depth = Math.max(0, -e);
      const prox = land ? 0 : Math.exp(-depth / 55);
      const dNorm = clamp(Math.log1p(depth / 25) / Math.log1p(2500 / 25), 0, 1) * (1 - land);
      coast[p4] = land * 255;
      coast[p4 + 1] = Math.round(prox * 255);
      coast[p4 + 2] = Math.round(dNorm * 255);
      coast[p4 + 3] = 255;
    }
  }

  // Smooth land mask R channel (3x3 box pass) for crisp anti-aliased coast hairline
  const landCopy = new Uint8Array(gridW * gridH);
  for (let i = 0; i < gridW * gridH; i++) landCopy[i] = coast[i * 4];
  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      const sum =
        landCopy[(y - 1) * gridW + x - 1] + landCopy[(y - 1) * gridW + x] + landCopy[(y - 1) * gridW + x + 1] +
        landCopy[y * gridW + x - 1] + landCopy[y * gridW + x] * 2 + landCopy[y * gridW + x + 1] +
        landCopy[(y + 1) * gridW + x - 1] + landCopy[(y + 1) * gridW + x] + landCopy[(y + 1) * gridW + x + 1];
      coast[(y * gridW + x) * 4] = Math.round(sum / 10);
    }
  }

  const centerLon = 0.5 * (lonMin + lonMax);
  const centerLat = 0.5 * (latMin + latMax);
  const kmLat = (Math.PI / 180) * EARTH_RADIUS_KM;
  const kmLon = kmLat * Math.cos((centerLat * Math.PI) / 180);
  const widthKm = (lonMax - lonMin) * kmLon;
  const heightKm = (latMax - latMin) * kmLat;
  const shadow = bakeShadowJs(height, gridW, gridH, (widthKm * 1000) / gridW);

  return {
    meta: {
      lonMin,
      latMin,
      lonMax,
      latMax,
      centerLon,
      centerLat,
      widthKm,
      heightKm,
      gridW,
      gridH,
      minElevM: Math.round(minElev),
      maxElevM: Math.round(maxElev),
      files: { height: "", albedo: "", shadow: "", coast: "" },
    },
    height,
    albedo,
    albedoW: gridW,
    albedoH: gridH,
    shadow,
    coast,
  };
};

// Broad stylized world continent blobs (for offline procedural globe)
const WORLD_POLYS: LonLat[][] = [
  // Eurasia (simplified)
  [[-9, 36], [10, 44], [28, 41], [40, 36], [52, 24], [68, 23], [77, 8], [88, 22], [100, 14], [104, 1], [109, 12], [122, 31], [129, 35], [140, 52], [168, 66], [120, 73], [60, 70], [20, 69], [-5, 50]],
  // Africa
  [[-17, 15], [-6, 35], [11, 37], [32, 31], [43, 12], [51, 11], [40, -10], [28, -33], [18, -34], [12, -16], [9, 4], [-8, 5]],
  // North America
  [[-166, 60], [-140, 69], [-90, 70], [-56, 52], [-75, 35], [-81, 25], [-97, 22], [-84, 9], [-105, 20], [-124, 42], [-135, 57]],
  // South America
  [[-78, 9], [-60, 8], [-35, -6], [-40, -22], [-58, -38], [-68, -55], [-74, -45], [-71, -18], [-81, -5]],
  // Australia
  [[114, -22], [130, -12], [142, -11], [153, -28], [146, -39], [130, -32], [115, -34]],
  // Indonesia/SEA islands
  SUMATRA, JAVA, BORNEO,
  // Japan
  [[130, 31], [136, 34], [141, 41], [145, 44], [140, 44], [135, 36]],
];

const buildProceduralWorld = (w = 512, h = 256): WorldBuffers => {
  const albedo = new Uint8Array(w * h * 4);
  const mask = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const lat = 90 - (y / (h - 1)) * 180;
    for (let x = 0; x < w; x++) {
      const lon = -180 + (x / (w - 1)) * 360;
      const wx = lon + (fbm(lon * 0.12 + 4, lat * 0.12 - 2, 3) - 0.5) * 6;
      const wy = lat + (fbm(lon * 0.12 - 6, lat * 0.12 + 5, 3) - 0.5) * 6;
      let d = Infinity;
      for (const poly of WORLD_POLYS) {
        const pd = polySdf(wx, wy, poly);
        if (pd < d) d = pd;
      }
      const land = d < 0 ? 1 : 0;
      const idx = (y * w + x) * 4;
      const g = fbm(lon * 0.25, lat * 0.25, 3);
      albedo[idx] = land ? Math.round(70 + g * 55) : 16;
      albedo[idx + 1] = land ? Math.round(74 + g * 50) : 28;
      albedo[idx + 2] = land ? Math.round(66 + g * 45) : 44;
      albedo[idx + 3] = 255;

      mask[idx] = land * 255;
      mask[idx + 1] = land ? 0 : Math.round(Math.exp(-d / 5.5) * 255);
      mask[idx + 2] = land ? 0 : Math.round(clamp(d / 28, 0, 1) * 255);
      mask[idx + 3] = 255;
    }
  }
  return { width: w, height: h, albedo, mask };
};

export const generateProceduralTerrain = (
  preset: "malacca" | "generic" = "malacca"
): LoadedTerrainData => {
  const fine = buildProceduralRegion([95.5, -1.5, 106.5, 7.8], 256, 256, preset);
  const wide = buildProceduralRegion([86.0, -11.5, 119.0, 16.5], 160, 160, preset);
  const world = buildProceduralWorld(512, 256);

  return {
    meta: {
      schemaVersion: 1,
      credits: "Procedural Relief Terrain (Offline Synthetic DEM Mode) · Map Atlas Engine",
      fine: fine.meta,
      wide: wide.meta,
    },
    fine,
    wide,
    world,
  };
};

