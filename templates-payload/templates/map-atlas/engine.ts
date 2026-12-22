import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  clamp,
  createRng,
  DEG2RAD,
  EARTH_RADIUS_KM,
  easeInOutCubic,
  easeOutCubic,
  evaluateCamera,
  lerp,
  lonLatToLocalKm,
  lonLatToSphere,
  smoothstep,
} from "./math";
import type { LoadedTerrainData, RegionBuffers, WorldBuffers } from "./procedural";
import {
  ATMOSPHERE_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  CUTAWAY_FRAGMENT_SHADER,
  CUTAWAY_VERTEX_SHADER,
  GLOBE_FRAGMENT_SHADER,
  GLOBE_VERTEX_SHADER,
  ROUTE_FRAGMENT_SHADER,
  ROUTE_VERTEX_SHADER,
  TERRAIN_FRAGMENT_SHADER,
  TERRAIN_VERTEX_SHADER,
} from "./shaders";
import { getRoleColors } from "./theme";
import type {
  CutawaySpec,
  EvaluatedCamera,
  LonLat,
  MapAtlasSceneSpec,
  MapAtlasTheme,
  MarkerSpec,
  PillarSpec,
  RouteSpec,
  TerrainPackageMeta,
  TerrainRegionMeta,
} from "./types";

export const VIEW_W = 1920;
export const VIEW_H = 1080;

const GLOBE_R = EARTH_RADIUS_KM;
const SUN_DIR = new THREE.Vector3(0.84, 0.36, 0.41).normalize();

export interface ProjectedPoint {
  x: number;
  y: number;
  visible: boolean;
  depth: number;
}

export interface FrameState {
  t: number;
  cam: EvaluatedCamera;
  activeCutaway: {
    spec: CutawaySpec;
    profile: number[];
    openT: number;
    opacity: number;
    leftPt: ProjectedPoint;
    rightPt: ProjectedPoint;
    bottomLeftPt: ProjectedPoint;
    bottomRightPt: ProjectedPoint;
  } | null;
  projectLonLat: (lon: number, lat: number, elevKm?: number) => ProjectedPoint;
  projectLocalKm: (x: number, y: number, z: number) => ProjectedPoint;
}

/** Load an image URL into an RGBA Uint8Array using an offscreen 2D canvas */
const loadImageRgba = async (
  url: string
): Promise<{ data: Uint8Array; width: number; height: number }> => {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = (err) => reject(new Error(`Image load failed: ${url} (${String(err)})`));
    el.src = url;
  });
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable for texture decoding");
  ctx.drawImage(img, 0, 0);
  const id = ctx.getImageData(0, 0, c.width, c.height);
  return { data: new Uint8Array(id.data.buffer), width: c.width, height: c.height };
};

const loadRegion = async (
  resolveUrl: (rel: string) => string,
  meta: TerrainRegionMeta
): Promise<RegionBuffers> => {
  const [heightBuf, albedoImg, shadowImg, coastImg] = await Promise.all([
    fetch(resolveUrl(meta.files.height)).then((r) => {
      if (!r.ok) throw new Error(`Failed to fetch ${meta.files.height}: ${r.status}`);
      return r.arrayBuffer();
    }),
    loadImageRgba(resolveUrl(meta.files.albedo)),
    loadImageRgba(resolveUrl(meta.files.shadow)),
    loadImageRgba(resolveUrl(meta.files.coast)),
  ]);

  const height = new Float32Array(heightBuf);
  const shadow = new Uint8Array(shadowImg.width * shadowImg.height);
  for (let i = 0; i < shadow.length; i++) shadow[i] = shadowImg.data[i * 4];

  return {
    meta,
    height,
    albedo: albedoImg.data,
    albedoW: albedoImg.width,
    albedoH: albedoImg.height,
    shadow,
    coast: coastImg.data,
  };
};

export const loadTerrainPackage = async (
  resolveUrl: (rel: string) => string
): Promise<LoadedTerrainData> => {
  const metaResp = await fetch(resolveUrl("meta.json"));
  if (!metaResp.ok) {
    throw new Error(`Failed to load terrain meta.json: ${metaResp.status}`);
  }
  const meta = (await metaResp.json()) as TerrainPackageMeta;
  const fine = await loadRegion(resolveUrl, meta.fine);
  const wide = meta.wide ? await loadRegion(resolveUrl, meta.wide) : undefined;
  let world: WorldBuffers | undefined;
  if (meta.world) {
    const [wa, wm] = await Promise.all([
      loadImageRgba(resolveUrl(meta.world.albedo)),
      loadImageRgba(resolveUrl(meta.world.mask)),
    ]);
    world = { width: wa.width, height: wa.height, albedo: wa.data, mask: wm.data };
  }
  return { meta, fine, wide, world };
};

interface RouteRuntime {
  spec: RouteSpec;
  samples: THREE.Vector3[];
  cumDist: number[];
  totalDist: number;
  glowMat: THREE.ShaderMaterial;
  casingMat?: THREE.ShaderMaterial;
  trafficMesh?: THREE.InstancedMesh;
  trafficOffsets: number[];
}

interface PillarRuntime {
  spec: PillarSpec;
  group: THREE.Group;
  slabs: THREE.Mesh[];
  worldPos: THREE.Vector3;
}

interface MarkerRuntime {
  spec: MarkerSpec;
  group: THREE.Group;
  ring: THREE.Mesh;
  ring2?: THREE.Mesh;
  core: THREE.Mesh;
}

interface CutawayRuntime {
  spec: CutawaySpec;
  profile: number[];
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  originKm: THREE.Vector2;
  normalKm: THREE.Vector2;
  wallHeightKm: number;
  leftWorld: THREE.Vector3;
  rightWorld: THREE.Vector3;
  bottomLeftWorld: THREE.Vector3;
  bottomRightWorld: THREE.Vector3;
}

/** Sample elevation (meters) bilinearly from fine (or wide) region buffers */
const sampleRegionElevM = (reg: RegionBuffers | undefined, lon: number, lat: number): number => {
  if (!reg) return -30;
  const { lonMin, lonMax, latMin, latMax, gridW, gridH } = reg.meta;
  if (lon < lonMin || lon > lonMax || lat < latMin || lat > latMax) return -30;
  const u = clamp((lon - lonMin) / (lonMax - lonMin), 0, 1) * (gridW - 1);
  const v = clamp((latMax - lat) / (latMax - latMin), 0, 1) * (gridH - 1);
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const x1 = Math.min(x0 + 1, gridW - 1);
  const y1 = Math.min(y0 + 1, gridH - 1);
  const fx = u - x0;
  const fy = v - y0;
  const h = reg.height;
  return (
    h[y0 * gridW + x0] * (1 - fx) * (1 - fy) +
    h[y0 * gridW + x1] * fx * (1 - fy) +
    h[y1 * gridW + x0] * (1 - fx) * fy +
    h[y1 * gridW + x1] * fx * fy
  );
};

/** Smooth Catmull-Rom spline resample for a route */
const resampleRoute = (
  pts: LonLat[],
  refLon: number,
  refLat: number,
  elevFn: (lon: number, lat: number) => number,
  liftKm: number,
  divisionsPerSeg = 14
): { samples: THREE.Vector3[]; cumDist: number[]; totalDist: number } => {
  const ctrl = pts.map(([lo, la]) => {
    const [x, z] = lonLatToLocalKm(lo, la, refLon, refLat);
    return new THREE.Vector3(x, 0, z);
  });
  const curve = new THREE.CatmullRomCurve3(ctrl, false, "catmullrom", 0.45);
  const count = Math.max(24, (pts.length - 1) * divisionsPerSeg);
  const raw = curve.getPoints(count);

  const kmLat = (Math.PI / 180) * EARTH_RADIUS_KM;
  const kmLon = kmLat * Math.cos(refLat * DEG2RAD);
  const samples = raw.map((p) => {
    const lon = refLon + p.x / kmLon;
    const lat = refLat - p.z / kmLat;
    const y = Math.max(0, elevFn(lon, lat)) + liftKm;
    return new THREE.Vector3(p.x, y, p.z);
  });

  const cumDist: number[] = [0];
  for (let i = 1; i < samples.length; i++) {
    cumDist.push(cumDist[i - 1] + samples[i].distanceTo(samples[i - 1]));
  }
  return { samples, cumDist, totalDist: cumDist[cumDist.length - 1] || 1 };
};

const buildRibbonGeometry = (
  samples: THREE.Vector3[],
  cumDist: number[],
  totalDist: number
): THREE.BufferGeometry => {
  const n = samples.length;
  const positions = new Float32Array(n * 2 * 3);
  const prevs = new Float32Array(n * 2 * 3);
  const nexts = new Float32Array(n * 2 * 3);
  const sides = new Float32Array(n * 2);
  const alongs = new Float32Array(n * 2);
  const dists = new Float32Array(n * 2);
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const cur = samples[i];
    const prv = samples[Math.max(0, i - 1)];
    const nxt = samples[Math.min(n - 1, i + 1)];
    const along = cumDist[i] / totalDist;
    const dKm = cumDist[i];

    for (let s = 0; s < 2; s++) {
      const vi = i * 2 + s;
      positions.set([cur.x, cur.y, cur.z], vi * 3);
      prevs.set([prv.x, prv.y, prv.z], vi * 3);
      nexts.set([nxt.x, nxt.y, nxt.z], vi * 3);
      sides[vi] = s === 0 ? -1 : 1;
      alongs[vi] = along;
      dists[vi] = dKm;
    }

    if (i < n - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aPrev", new THREE.BufferAttribute(prevs, 3));
  geo.setAttribute("aNext", new THREE.BufferAttribute(nexts, 3));
  geo.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
  geo.setAttribute("aAlong", new THREE.BufferAttribute(alongs, 1));
  geo.setAttribute("aDistKm", new THREE.BufferAttribute(dists, 1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
};

export class MapAtlasEngine {
  private glCanvas: HTMLCanvasElement;
  private dofCanvas: HTMLCanvasElement;
  private dofCtx: CanvasRenderingContext2D | null;
  private renderer: THREE.WebGLRenderer;
  private mapScene: THREE.Scene;
  private mapCamera: THREE.PerspectiveCamera;
  private mapComposer: EffectComposer;
  private mapBloom: UnrealBloomPass;

  private globeScene: THREE.Scene;
  private globeCamera: THREE.PerspectiveCamera;
  private globeComposer: EffectComposer;
  private globeMarker!: THREE.Mesh;

  private terrainMats: THREE.ShaderMaterial[] = [];
  private apronMesh!: THREE.Mesh;
  private nightLightsMat: THREE.ShaderMaterial | null = null;
  private routes: RouteRuntime[] = [];
  private pillars: PillarRuntime[] = [];
  private markers: MarkerRuntime[] = [];
  private cutaways: CutawayRuntime[] = [];

  private sceneSpec: MapAtlasSceneSpec;
  private theme: MapAtlasTheme;
  private terrain: LoadedTerrainData;
  private landExag: number;
  private isProcedural: boolean;
  private globeMat!: THREE.ShaderMaterial;

  private dummyObj = new THREE.Object3D();
  private tmpVec = new THREE.Vector3();

  constructor(
    sceneSpec: MapAtlasSceneSpec,
    theme: MapAtlasTheme,
    terrain: LoadedTerrainData,
    isProcedural = false
  ) {
    this.sceneSpec = sceneSpec;
    this.theme = theme;
    this.terrain = terrain;
    this.isProcedural = isProcedural;
    this.landExag = sceneSpec.landExaggeration ?? 3.4;

    this.glCanvas = document.createElement("canvas");
    this.glCanvas.width = VIEW_W;
    this.glCanvas.height = VIEW_H;

    this.dofCanvas = document.createElement("canvas");
    this.dofCanvas.width = VIEW_W / 2;
    this.dofCanvas.height = VIEW_H / 2;
    this.dofCtx = this.dofCanvas.getContext("2d");

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.glCanvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(VIEW_W, VIEW_H, false);
    this.renderer.setPixelRatio(1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = theme.exposure;

    // --- Flat 3D Map Scene ---
    this.mapScene = new THREE.Scene();
    this.mapScene.background = new THREE.Color(theme.fog);
    this.mapCamera = new THREE.PerspectiveCamera(38, VIEW_W / VIEW_H, 2, 18000);

    const dirLight = new THREE.DirectionalLight(0xfff4e0, 1.35);
    dirLight.position.copy(SUN_DIR).multiplyScalar(1000);
    this.mapScene.add(dirLight);
    this.mapScene.add(new THREE.AmbientLight(0x6e84a3, 0.55));

    this.mapComposer = new EffectComposer(this.renderer);
    this.mapComposer.addPass(new RenderPass(this.mapScene, this.mapCamera));
    this.mapBloom = new UnrealBloomPass(
      new THREE.Vector2(VIEW_W, VIEW_H),
      theme.bloomStrength,
      theme.bloomRadius,
      theme.bloomThreshold
    );
    this.mapComposer.addPass(this.mapBloom);
    this.mapComposer.addPass(new OutputPass());

    // --- 3D Globe Scene ---
    this.globeScene = new THREE.Scene();
    this.globeScene.background = new THREE.Color(theme.spaceBg);
    this.globeCamera = new THREE.PerspectiveCamera(38, VIEW_W / VIEW_H, 20, 60000);

    this.globeComposer = new EffectComposer(this.renderer);
    this.globeComposer.addPass(new RenderPass(this.globeScene, this.globeCamera));
    this.globeComposer.addPass(
      new UnrealBloomPass(
        new THREE.Vector2(VIEW_W, VIEW_H),
        theme.bloomStrength * 0.85,
        0.5,
        0.85
      )
    );
    this.globeComposer.addPass(new OutputPass());

    this.buildTerrain();
    this.buildNightLights();
    this.buildGlobe();
    this.buildRoutes();
    this.buildPillars();
    this.buildMarkers();
    this.buildCutaways();
  }

  private sampleElevKm(lon: number, lat: number): number {
    const f = this.terrain.fine.meta;
    let m = -30;
    if (lon >= f.lonMin && lon <= f.lonMax && lat >= f.latMin && lat <= f.latMax) {
      m = sampleRegionElevM(this.terrain.fine, lon, lat);
    } else if (this.terrain.wide) {
      m = sampleRegionElevM(this.terrain.wide, lon, lat);
    }
    return m >= 0 ? (m / 1000) * this.landExag : (m / 1000) * 0.25;
  }

  private makeRegionMesh(
    reg: RegionBuffers,
    segs: number,
    yOffset: number,
    featherEdge = 0.0
  ): THREE.Mesh {
    const { gridW, gridH, widthKm, heightKm, centerLon, centerLat, lonMin, lonMax, latMin, latMax } =
      reg.meta;

    const canFloatLinear = Boolean(this.renderer.extensions.get("OES_texture_float_linear"));
    const heightTex = new THREE.DataTexture(
      reg.height,
      gridW,
      gridH,
      THREE.RedFormat,
      THREE.FloatType
    );
    heightTex.minFilter = canFloatLinear ? THREE.LinearFilter : THREE.NearestFilter;
    heightTex.magFilter = canFloatLinear ? THREE.LinearFilter : THREE.NearestFilter;
    heightTex.unpackAlignment = 1;
    heightTex.flipY = false;
    heightTex.needsUpdate = true;

    const albedoTex = new THREE.DataTexture(
      reg.albedo,
      reg.albedoW,
      reg.albedoH,
      THREE.RGBAFormat
    );
    albedoTex.minFilter = THREE.LinearFilter;
    albedoTex.magFilter = THREE.LinearFilter;
    albedoTex.colorSpace = THREE.SRGBColorSpace;
    albedoTex.flipY = true;
    albedoTex.needsUpdate = true;

    const shadowTex = new THREE.DataTexture(reg.shadow, gridW, gridH, THREE.RedFormat);
    shadowTex.minFilter = THREE.LinearFilter;
    shadowTex.magFilter = THREE.LinearFilter;
    shadowTex.unpackAlignment = 1;
    shadowTex.flipY = false;
    shadowTex.needsUpdate = true;

    const coastTex = new THREE.DataTexture(reg.coast, gridW, gridH, THREE.RGBAFormat);
    coastTex.minFilter = THREE.LinearFilter;
    coastTex.magFilter = THREE.LinearFilter;
    coastTex.flipY = false;
    coastTex.needsUpdate = true;

    const [ox, oz] = lonLatToLocalKm(centerLon, centerLat, this.sceneSpec.refLon, this.sceneSpec.refLat);
    const geo = new THREE.PlaneGeometry(widthKm, heightKm, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const t = this.theme;
    const mat = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERTEX_SHADER,
      fragmentShader: TERRAIN_FRAGMENT_SHADER,
      transparent: featherEdge > 0.001,
      uniforms: {
        uHeightTex: { value: heightTex },
        uAlbedoTex: { value: albedoTex },
        uShadowTex: { value: shadowTex },
        uCoastTex: { value: coastTex },
        uLandExag: { value: this.landExag },
        uSeaExag: { value: 0.25 },
        uIsProcedural: { value: this.isProcedural ? 1.0 : 0.0 },
        uFeatherEdge: { value: featherEdge },
        uTime: { value: 0 },
        uSizeKm: { value: new THREE.Vector2(widthKm, heightKm) },
        uTexelSize: { value: new THREE.Vector2(1 / gridW, 1 / gridH) },
        uYOffset: { value: yOffset },
        uLonRange: { value: new THREE.Vector2(lonMin, lonMax) },
        uLatRange: { value: new THREE.Vector2(latMin, latMax) },
        uSunDir: { value: SUN_DIR.clone() },

        uSeaDeep: { value: new THREE.Color(t.seaDeep) },
        uSeaMid: { value: new THREE.Color(t.seaMid) },
        uSeaShallow: { value: new THREE.Color(t.seaShallow) },
        uCoastRim: { value: new THREE.Color(t.coastRim) },
        uLandLow: { value: new THREE.Color(t.landLow) },
        uLandMid: { value: new THREE.Color(t.landMid) },
        uLandPeak: { value: new THREE.Color(t.landPeak) },
        uSatColorMix: { value: t.satColorMix },
        uContourLand: { value: new THREE.Color(t.contourLand) },
        uContourSea: { value: new THREE.Color(t.contourSea) },
        uGraticule: { value: new THREE.Color(t.graticule) },
        uPrimaryGlow: { value: new THREE.Color(t.primaryGlow) },
        uFogColor: { value: new THREE.Color(t.fog) },
        uCamDistKm: { value: 1200 },

        uHasHole: { value: 0.0 },
        uHoleLonLat: { value: new THREE.Vector4(0, 0, 0, 0) },
        uCutActive: { value: 0.0 },
        uCutOriginKm: { value: new THREE.Vector2(0, 0) },
        uCutNormalKm: { value: new THREE.Vector2(0, 1) },
      },
    });

    this.terrainMats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(ox, 0, oz);
    return mesh;
  }

  private buildTerrain(): void {
    // Wide regional terrain mesh underneath (renders solid, no hard hole seam)
    if (this.terrain.wide) {
      const wideMesh = this.makeRegionMesh(this.terrain.wide, 160, -0.65, 0.0);
      wideMesh.renderOrder = 0;
      this.mapScene.add(wideMesh);
    }

    // Fine terrain mesh with smooth 8% edge feathering over wide LOD (zero rectangular seam)
    const fineMesh = this.makeRegionMesh(
      this.terrain.fine,
      this.isProcedural ? 200 : 280,
      0.0,
      this.terrain.wide ? 0.08 : 0.0
    );
    fineMesh.renderOrder = 1;
    this.mapScene.add(fineMesh);

    // Vast dark ocean floor apron so horizon never shows raw void
    const apronGeo = new THREE.PlaneGeometry(36000, 36000);
    apronGeo.rotateX(-Math.PI / 2);
    const apronMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(this.theme.seaDeep) });
    this.apronMesh = new THREE.Mesh(apronGeo, apronMat);
    this.apronMesh.position.y = -3.2;
    this.mapScene.add(this.apronMesh);
  }

  private buildNightLights(): void {
    const clusters = this.sceneSpec.nightLights;
    if (!clusters || clusters.length === 0) return;

    const rng = createRng(77123);
    const positions: number[] = [];
    const sizes: number[] = [];
    for (const c of clusters) {
      const [cx, cz] = lonLatToLocalKm(c.lon, c.lat, this.sceneSpec.refLon, this.sceneSpec.refLat);
      const count = Math.round(52 * (c.intensity ?? 1));
      for (let i = 0; i < count; i++) {
        const ang = rng() * Math.PI * 2;
        const dist = Math.pow(rng(), 1.85) * c.radiusKm;
        const x = cx + Math.cos(ang) * dist;
        const z = cz + Math.sin(ang) * dist;
        const elev = Math.max(0.4, this.sampleElevKm(c.lon, c.lat) + 0.8 + rng() * 0.3);
        positions.push(x, elev, z);
        sizes.push(1.8 + rng() * 2.8);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      uniforms: {
        uColor: { value: new THREE.Color(this.theme.primaryCore) },
        uOpacity: { value: this.isProcedural ? 0.24 : 0.42 },
        uCutActive: { value: 0.0 },
        uCutOriginKm: { value: new THREE.Vector2(0, 0) },
        uCutNormalKm: { value: new THREE.Vector2(0, 1) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        varying vec2 vWorldXZ;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          vec4 mv = viewMatrix * wp;
          float px = aSize * (220.0 / max(-mv.z, 120.0));
          gl_PointSize = clamp(px, 1.0, 3.6);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uCutActive;
        uniform vec2 uCutOriginKm;
        uniform vec2 uCutNormalKm;
        varying vec2 vWorldXZ;
        void main() {
          if (uCutActive > 0.5 && dot(vWorldXZ - uCutOriginKm, uCutNormalKm) < 0.0) discard;
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d2 = dot(uv, uv) * 4.0;
          if (d2 > 1.0) discard;
          float glow = exp(-d2 * 3.8);
          gl_FragColor = vec4(uColor * glow * 1.15, glow * uOpacity);
        }
      `,
    });
    this.nightLightsMat = mat;
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 2;
    this.mapScene.add(pts);
  }

  private buildGlobe(): void {
    const t = this.theme;

    // Crisp deterministic starfield
    const rng = createRng(40491);
    const starCount = 1600;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = rng();
      const v = rng();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 34000 + rng() * 12000;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdce6f5,
      size: 48,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.globeScene.add(new THREE.Points(starGeo, starMat));

    // World textures
    const w = this.terrain.world;
    const worldAlbedo = new THREE.DataTexture(
      w ? w.albedo : new Uint8Array([20, 30, 45, 255]),
      w ? w.width : 1,
      w ? w.height : 1,
      THREE.RGBAFormat
    );
    worldAlbedo.flipY = true;
    worldAlbedo.minFilter = THREE.LinearFilter;
    worldAlbedo.magFilter = THREE.LinearFilter;
    worldAlbedo.colorSpace = THREE.SRGBColorSpace;
    worldAlbedo.needsUpdate = true;

    const worldMask = new THREE.DataTexture(
      w ? w.mask : new Uint8Array([0, 0, 255, 255]),
      w ? w.width : 1,
      w ? w.height : 1,
      THREE.RGBAFormat
    );
    worldMask.flipY = true;
    worldMask.minFilter = THREE.LinearFilter;
    worldMask.magFilter = THREE.LinearFilter;
    worldMask.needsUpdate = true;

    const [fx, fy, fz] = lonLatToSphere(this.sceneSpec.refLon, this.sceneSpec.refLat, 1);
    const globeSun = new THREE.Vector3(fx + 0.55, fy + 0.35, fz + 0.25).normalize();

    const sphereGeo = new THREE.SphereGeometry(GLOBE_R, 96, 64);
    const sphereMat = new THREE.ShaderMaterial({
      vertexShader: GLOBE_VERTEX_SHADER,
      fragmentShader: GLOBE_FRAGMENT_SHADER,
      uniforms: {
        uWorldAlbedo: { value: worldAlbedo },
        uWorldMask: { value: worldMask },
        uSunDir: { value: globeSun },
        uSeaDeep: { value: new THREE.Color(t.seaDeep) },
        uSeaShallow: { value: new THREE.Color(t.seaShallow) },
        uLandLow: { value: new THREE.Color(t.landLow) },
        uLandPeak: { value: new THREE.Color(t.landPeak) },
        uCoastRim: { value: new THREE.Color(t.coastRim) },
        uGraticule: { value: new THREE.Color(t.graticule) },
        uAtmosphere: { value: new THREE.Color(t.atmosphere) },
        uFocusDir: { value: new THREE.Vector3(fx, fy, fz).normalize() },
        uPrimaryGlow: { value: new THREE.Color(t.primaryGlow) },
        uIsProcedural: { value: this.isProcedural ? 1.0 : 0.0 },
      },
    });
    this.globeMat = sphereMat;
    this.globeScene.add(new THREE.Mesh(sphereGeo, sphereMat));

    // Outer Fresnel atmosphere shell
    const atmoGeo = new THREE.SphereGeometry(GLOBE_R * 1.038, 64, 48);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(t.atmosphere) },
        uSunDir: { value: globeSun },
      },
    });
    this.globeScene.add(new THREE.Mesh(atmoGeo, atmoMat));

    // Glowing target beacon on globe surface (for reference region)
    const [bx, by, bz] = lonLatToSphere(this.sceneSpec.refLon, this.sceneSpec.refLat, GLOBE_R + 18);
    const beaconGeo = new THREE.RingGeometry(45, 95, 48);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(t.primaryCore).multiplyScalar(1.35),
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.globeMarker = new THREE.Mesh(beaconGeo, beaconMat);
    this.globeMarker.position.set(bx, by, bz);
    this.globeMarker.lookAt(bx * 2, by * 2, bz * 2);
    this.globeScene.add(this.globeMarker);

    // Curved 3D great-circle trade arcs arching across the globe
    for (const arc of this.sceneSpec.globeArcs ?? []) {
      const a = new THREE.Vector3(...lonLatToSphere(arc.from[0], arc.from[1], 1)).normalize();
      const b = new THREE.Vector3(...lonLatToSphere(arc.to[0], arc.to[1], 1)).normalize();
      const maxAlt = arc.altitudeKm ?? 780;
      const segs = 64;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const dir = a.clone().lerp(b, u).normalize();
        const r = GLOBE_R + 18 + Math.sin(u * Math.PI) * maxAlt;
        pts.push(dir.multiplyScalar(r));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const rc = getRoleColors(t, arc.role ?? "primary");
      const tubeGeo = new THREE.TubeGeometry(curve, 64, 7.2, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(rc.core).multiplyScalar(1.08),
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      this.globeScene.add(new THREE.Mesh(tubeGeo, tubeMat));
    }
  }

  private buildRoutes(): void {
    const rng = createRng(9917);
    for (const spec of this.sceneSpec.routes) {
      const lift = spec.liftKm ?? 1.4;
      const { samples, cumDist, totalDist } = resampleRoute(
        spec.points,
        this.sceneSpec.refLon,
        this.sceneSpec.refLat,
        (lo, la) => this.sampleElevKm(lo, la),
        lift,
        16
      );
      const geo = buildRibbonGeometry(samples, cumDist, totalDist);
      const rc = getRoleColors(this.theme, spec.role);

      let casingMat: THREE.ShaderMaterial | undefined;
      if (spec.cased) {
        casingMat = new THREE.ShaderMaterial({
          vertexShader: ROUTE_VERTEX_SHADER,
          fragmentShader: ROUTE_FRAGMENT_SHADER,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            uWidthKm: { value: spec.widthKm },
            uMinPx: { value: spec.minPx ?? 3.0 },
            uResolutionY: { value: VIEW_H },
            uFovRad: { value: 38 * DEG2RAD },
            uIsCasing: { value: 1.0 },
            uGlowColor: { value: new THREE.Color(rc.glow) },
            uCoreColor: { value: new THREE.Color(rc.core) },
            uCasingColor: { value: new THREE.Color(this.theme.casing) },
            uProgress: { value: 0 },
            uOpacity: { value: 0 },
            uTime: { value: 0 },
            uPulseSpeed: { value: spec.pulseSpeed ?? 1.0 },
            uDashed: { value: spec.dashed ? 1.0 : 0.0 },
            uCutActive: { value: 0.0 },
            uCutOriginKm: { value: new THREE.Vector2(0, 0) },
            uCutNormalKm: { value: new THREE.Vector2(0, 1) },
          },
        });
        const cm = new THREE.Mesh(geo, casingMat);
        cm.renderOrder = 2;
        cm.position.y = -0.15;
        this.mapScene.add(cm);
      }

      const glowMat = new THREE.ShaderMaterial({
        vertexShader: ROUTE_VERTEX_SHADER,
        fragmentShader: ROUTE_FRAGMENT_SHADER,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        uniforms: {
          uWidthKm: { value: spec.widthKm },
          uMinPx: { value: spec.minPx ?? 3.2 },
          uResolutionY: { value: VIEW_H },
          uFovRad: { value: 38 * DEG2RAD },
          uIsCasing: { value: 0.0 },
          uGlowColor: { value: new THREE.Color(rc.glow) },
          uCoreColor: { value: new THREE.Color(rc.core) },
          uCasingColor: { value: new THREE.Color(this.theme.casing) },
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uPulseSpeed: { value: spec.pulseSpeed ?? 1.0 },
          uDashed: { value: spec.dashed ? 1.0 : 0.0 },
          uCutActive: { value: 0.0 },
          uCutOriginKm: { value: new THREE.Vector2(0, 0) },
          uCutNormalKm: { value: new THREE.Vector2(0, 1) },
        },
      });
      const mesh = new THREE.Mesh(geo, glowMat);
      mesh.renderOrder = 3;
      this.mapScene.add(mesh);

      // Optional animated ship/vessel glyphs
      let trafficMesh: THREE.InstancedMesh | undefined;
      const trafficOffsets: number[] = [];
      const count = spec.trafficCount ?? 0;
      if (count > 0) {
        const shipGeo = new THREE.PlaneGeometry(1.0, 2.8);
        shipGeo.rotateX(-Math.PI / 2);
        const shipMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(this.theme.traffic).multiplyScalar(1.2),
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          toneMapped: false,
        });
        trafficMesh = new THREE.InstancedMesh(shipGeo, shipMat, count);
        trafficMesh.renderOrder = 4;
        for (let i = 0; i < count; i++) {
          trafficOffsets.push((i / count + rng() * 0.06) % 1);
        }
        this.mapScene.add(trafficMesh);
      }

      this.routes.push({
        spec,
        samples,
        cumDist,
        totalDist,
        glowMat,
        casingMat,
        trafficMesh,
        trafficOffsets,
      });
    }
  }

  private buildPillars(): void {
    for (const spec of this.sceneSpec.pillars) {
      const [x, z] = lonLatToLocalKm(spec.lon, spec.lat, this.sceneSpec.refLon, this.sceneSpec.refLat);
      const baseY = Math.max(0.5, this.sampleElevKm(spec.lon, spec.lat) + 0.5);
      const group = new THREE.Group();
      group.position.set(x, baseY, z);
      group.visible = false;

      const rc = getRoleColors(this.theme, spec.role);
      const slabGeo = new THREE.BoxGeometry(spec.widthKm, spec.slabHeightKm * 0.56, spec.widthKm);
      const slabs: THREE.Mesh[] = [];

      for (let i = 0; i < spec.slabs; i++) {
        const frac = i / Math.max(1, spec.slabs - 1);
        const baseCol = new THREE.Color(rc.glow).lerp(new THREE.Color(rc.core), frac * 0.55);
        // Per-face 3D shading so each stacked slab reads with crisp architectural depth
        const sideLit = new THREE.MeshBasicMaterial({
          color: baseCol.clone().multiplyScalar(0.78 + frac * 0.25),
          transparent: true,
          opacity: 0.94,
          toneMapped: false,
        });
        const sideDark = new THREE.MeshBasicMaterial({
          color: baseCol.clone().multiplyScalar(0.42 + frac * 0.16),
          transparent: true,
          opacity: 0.94,
          toneMapped: false,
        });
        const topCap = new THREE.MeshBasicMaterial({
          color: new THREE.Color(rc.core).multiplyScalar(0.95 + frac * 0.35),
          transparent: true,
          opacity: 0.96,
          toneMapped: false,
        });
        // BoxGeometry material order: +x, -x, +y (top), -y (bottom), +z, -z
        const m = new THREE.Mesh(slabGeo, [sideLit, sideDark, topCap, sideDark, sideLit, sideDark]);
        m.position.y = (i + 0.5) * spec.slabHeightKm;
        m.visible = false;
        group.add(m);
        slabs.push(m);
      }

      // Subtle glowing base plate
      const baseGeo = new THREE.RingGeometry(spec.widthKm * 0.68, spec.widthKm * 0.88, 32);
      baseGeo.rotateX(-Math.PI / 2);
      const baseMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(rc.core),
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const baseRing = new THREE.Mesh(baseGeo, baseMat);
      baseRing.position.y = 0.2;
      group.add(baseRing);

      this.mapScene.add(group);
      this.pillars.push({
        spec,
        group,
        slabs,
        worldPos: new THREE.Vector3(x, baseY, z),
      });
    }
  }

  private buildMarkers(): void {
    for (const spec of this.sceneSpec.markers) {
      const [x, z] = lonLatToLocalKm(spec.lon, spec.lat, this.sceneSpec.refLon, this.sceneSpec.refLat);
      const y = Math.max(1.8, this.sampleElevKm(spec.lon, spec.lat) + 1.8);
      const rc = getRoleColors(this.theme, spec.role);
      const group = new THREE.Group();
      group.position.set(x, y, z);
      group.visible = false;

      const coreGeo = new THREE.CircleGeometry(1, 32);
      coreGeo.rotateX(-Math.PI / 2);
      const coreMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(rc.core).multiplyScalar(1.3),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      group.add(core);

      const ringGeo = new THREE.RingGeometry(0.972, 1.0, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(rc.glow).multiplyScalar(1.15),
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      group.add(ring);

      let ring2: THREE.Mesh | undefined;
      if (spec.style === "radar" || spec.style === "chokepoint") {
        ring2 = new THREE.Mesh(ringGeo, ringMat.clone());
        group.add(ring2);
      }

      this.mapScene.add(group);
      this.markers.push({ spec, group, ring, ring2, core });
    }
  }

  private buildCutaways(): void {
    const kmLat = (Math.PI / 180) * EARTH_RADIUS_KM;
    const kmLon = kmLat * Math.cos(this.sceneSpec.refLat * DEG2RAD);

    for (const spec of this.sceneSpec.cutaways) {
      const [cx, cz] = lonLatToLocalKm(
        spec.center[0],
        spec.center[1],
        this.sceneSpec.refLon,
        this.sceneSpec.refLat
      );
      const rad = spec.angleDeg * DEG2RAD;
      const dirX = Math.cos(rad);
      const dirZ = Math.sin(rad);
      // Normal pointing toward KEPT side (slightly north-west)
      const normX = -dirZ;
      const normZ = dirX;

      const maxDepthM = spec.maxDepthM ?? 120;
      const depthExag = spec.depthExag ?? 260;
      const waterFrac = 0.62;
      const wallHeightKm = ((maxDepthM / 1000) * depthExag) / waterFrac;

      // Sample 64-point seabed profile along the cut line (blended with realistic channel depth)
      const profile = new Array<number>(64).fill(0.3);
      const targetMinM = spec.channelDepthM ?? 25;
      for (let i = 0; i < 64; i++) {
        const u = i / 63;
        const s = (u - 0.5) * spec.lengthKm;
        const wx = cx + dirX * s;
        const wz = cz + dirZ * s;
        const lon = this.sceneSpec.refLon + wx / kmLon;
        const lat = this.sceneSpec.refLat - wz / kmLat;
        const elevM = sampleRegionElevM(this.terrain.fine, lon, lat);
        // Sculpt crisp readable cross-section showing coasts at ends + shallow channel
        const edge = Math.abs(u - 0.5) * 2;
        const coastLift = smoothstep(0.76, 0.96, edge);
        const rawDepth = elevM < 0 ? -elevM : 0;
        const channelShape =
          targetMinM +
          Math.sin(u * Math.PI) * 14 +
          Math.sin(u * Math.PI * 5.0) * 3.5 +
          Math.cos(u * Math.PI * 11.0) * 1.4;
        const blended = lerp(channelShape, clamp(rawDepth, 6, maxDepthM), 0.35) * (1 - coastLift);
        profile[i] = clamp(blended / maxDepthM, 0.015, 0.96);
      }

      const geo = new THREE.PlaneGeometry(spec.lengthKm, wallHeightKm, 1, 1);
      const t = this.theme;
      const mat = new THREE.ShaderMaterial({
        vertexShader: CUTAWAY_VERTEX_SHADER,
        fragmentShader: CUTAWAY_FRAGMENT_SHADER,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
        uniforms: {
          uProfile: { value: profile },
          uReveal: { value: 0 },
          uOpacity: { value: 0 },
          uSeaShallow: { value: new THREE.Color(t.seaShallow) },
          uSeaDeep: { value: new THREE.Color(t.seaDeep) },
          uPrimaryGlow: { value: new THREE.Color(t.primaryGlow) },
          uPrimaryCore: { value: new THREE.Color(t.primaryCore) },
          uAlertColor: { value: new THREE.Color(t.alertHex) },
          uRulerColor: { value: new THREE.Color(t.ruler) },
          uMaxDepthM: { value: maxDepthM },
          uWaterFrac: { value: waterFrac },
          uShipDraftM: { value: spec.shipDraftM ?? 0 },
        },
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, -wallHeightKm * 0.5 + 0.4, cz);
      mesh.rotation.y = -rad;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 20;
      this.mapScene.add(mesh);

      const half = spec.lengthKm * 0.5;
      this.cutaways.push({
        spec,
        profile,
        mesh,
        mat,
        originKm: new THREE.Vector2(cx, cz),
        normalKm: new THREE.Vector2(normX, normZ),
        wallHeightKm,
        leftWorld: new THREE.Vector3(cx - dirX * half, 0.4, cz - dirZ * half),
        rightWorld: new THREE.Vector3(cx + dirX * half, 0.4, cz + dirZ * half),
        bottomLeftWorld: new THREE.Vector3(cx - dirX * half, -wallHeightKm + 0.4, cz - dirZ * half),
        bottomRightWorld: new THREE.Vector3(cx + dirX * half, -wallHeightKm + 0.4, cz + dirZ * half),
      });
    }
  }

  private updateCameras(cam: EvaluatedCamera): void {
    const [tx, tz] = lonLatToLocalKm(cam.lon, cam.lat, this.sceneSpec.refLon, this.sceneSpec.refLat);
    const pitch = cam.pitchDeg * DEG2RAD;
    const bearing = cam.bearingDeg * DEG2RAD;

    const horiz = cam.distKm * Math.cos(pitch);
    const cy = cam.distKm * Math.sin(pitch);
    // bearing=0 -> looking north (-Z), so camera sits south (+Z) of target
    const cx = tx - Math.sin(bearing) * horiz;
    const cz = tz + Math.cos(bearing) * horiz;

    this.mapCamera.fov = cam.fovDeg;
    this.mapCamera.near = Math.max(1.5, cam.distKm * 0.008);
    this.mapCamera.far = Math.max(12000, cam.distKm * 8.5);
    this.mapCamera.position.set(cx, cy, cz);
    this.mapCamera.lookAt(tx, 0, tz);
    this.mapCamera.updateProjectionMatrix();
    this.mapCamera.updateMatrixWorld();

    // Globe camera mathematically matched to (lon, lat, distKm, bearing, pitch)
    const targetS = new THREE.Vector3(...lonLatToSphere(cam.lon, cam.lat, GLOBE_R));
    const upN = targetS.clone().normalize();
    const northPole = new THREE.Vector3(0, 1, 0);
    const east = new THREE.Vector3().crossVectors(northPole, upN).normalize();
    const north = new THREE.Vector3().crossVectors(upN, east).normalize();

    const gDist = cam.distKm;
    const gPitch = lerp(pitch, 82 * DEG2RAD, smoothstep(3200, 11000, gDist));
    const gHoriz = gDist * Math.cos(gPitch);
    const gVert = gDist * Math.sin(gPitch);
    const backDir = north
      .clone()
      .multiplyScalar(-Math.cos(bearing))
      .addScaledVector(east, -Math.sin(bearing));

    const gPos = targetS
      .clone()
      .addScaledVector(upN, gVert)
      .addScaledVector(backDir, gHoriz);

    this.globeCamera.fov = cam.fovDeg;
    this.globeCamera.position.copy(gPos);
    this.globeCamera.up.copy(north);
    this.globeCamera.lookAt(targetS.clone().multiplyScalar(lerp(1.0, 0.25, smoothstep(4500, 13000, gDist))));
    this.globeCamera.updateProjectionMatrix();
    this.globeCamera.updateMatrixWorld();
  }

  private projectPoint(v: THREE.Vector3, activeCam: THREE.Camera): ProjectedPoint {
    this.tmpVec.copy(v).project(activeCam);
    const visible = this.tmpVec.z >= -1 && this.tmpVec.z <= 1;
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * VIEW_W,
      y: (-this.tmpVec.y * 0.5 + 0.5) * VIEW_H,
      visible,
      depth: this.tmpVec.z,
    };
  }

  public renderFrame(outCtx: CanvasRenderingContext2D, t: number): FrameState {
    const cam = evaluateCamera(
      this.sceneSpec.camera,
      t,
      this.sceneSpec.globeDissolveRangeKm ?? [2100, 3600]
    );
    this.updateCameras(cam);

    // Update terrain uniforms
    for (const m of this.terrainMats) {
      m.uniforms.uCamDistKm.value = cam.distKm;
      m.uniforms.uTime.value = t;
      m.uniforms.uCutActive.value = 0.0;
    }
    if (this.globeMat) {
      this.globeMat.uniforms.uIsProcedural.value = this.isProcedural ? 1.0 : 0.0;
    }

    // Update cutaways
    let activeCutaway: FrameState["activeCutaway"] = null;
    for (const cw of this.cutaways) {
      const { startSec, openDurSec, closeSec } = cw.spec;
      if (t >= startSec - 0.1 && (closeSec === undefined || t <= closeSec + 0.8)) {
        const openT = easeInOutCubic((t - startSec) / Math.max(0.1, openDurSec));
        const fadeOut = closeSec !== undefined ? 1 - smoothstep(closeSec, closeSec + 0.65, t) : 1;
        // Cutaway wall itself is rendered razor-sharp in overlay2d anchored to these 4 3D corners
        cw.mesh.visible = false;
        cw.mat.uniforms.uReveal.value = openT;
        cw.mat.uniforms.uOpacity.value = fadeOut;

        if (openT > 0.08 && fadeOut > 0.05) {
          // Ensure the terrain between the camera and the cutaway wall is always discarded
          const camDx = this.mapCamera.position.x - cw.originKm.x;
          const camDz = this.mapCamera.position.z - cw.originKm.y;
          const keepSign = camDx * cw.normalKm.x + camDz * cw.normalKm.y > 0 ? -1 : 1;
          for (const m of this.terrainMats) {
            m.uniforms.uCutActive.value = 1.0;
            m.uniforms.uCutOriginKm.value.copy(cw.originKm);
            m.uniforms.uCutNormalKm.value.set(cw.normalKm.x * keepSign, cw.normalKm.y * keepSign);
          }
          activeCutaway = {
            spec: cw.spec,
            profile: cw.profile,
            openT,
            opacity: fadeOut,
            leftPt: this.projectPoint(cw.leftWorld, this.mapCamera),
            rightPt: this.projectPoint(cw.rightWorld, this.mapCamera),
            bottomLeftPt: this.projectPoint(cw.bottomLeftWorld, this.mapCamera),
            bottomRightPt: this.projectPoint(cw.bottomRightWorld, this.mapCamera),
          };
        }
      } else {
        cw.mesh.visible = false;
      }
    }

    // Hide solid ocean apron while cutaway is open so the vertical seabed wall stands out
    if (this.apronMesh) {
      this.apronMesh.visible = activeCutaway === null;
    }
    if (this.nightLightsMat && this.terrainMats[0]) {
      this.nightLightsMat.uniforms.uCutActive.value = this.terrainMats[0].uniforms.uCutActive.value;
      this.nightLightsMat.uniforms.uCutOriginKm.value.copy(this.terrainMats[0].uniforms.uCutOriginKm.value);
      this.nightLightsMat.uniforms.uCutNormalKm.value.copy(this.terrainMats[0].uniforms.uCutNormalKm.value);
    }

    // Update routes & traffic
    const fovRad = cam.fovDeg * DEG2RAD;
    for (const rt of this.routes) {
      const { startSec, drawDurSec, fadeOutSec } = rt.spec;
      const prog = easeInOutCubic((t - startSec) / Math.max(0.1, drawDurSec));
      const fadeIn = smoothstep(startSec - 0.1, startSec + 0.25, t);
      const fadeOut = fadeOutSec !== undefined ? 1 - smoothstep(fadeOutSec, fadeOutSec + 0.7, t) : 1;
      const op = fadeIn * fadeOut * (1 - smoothstep(0.65, 0.95, cam.globeWeight));

      rt.glowMat.uniforms.uProgress.value = prog;
      rt.glowMat.uniforms.uOpacity.value = op;
      rt.glowMat.uniforms.uTime.value = t;
      rt.glowMat.uniforms.uFovRad.value = fovRad;
      const cutMat0 = this.terrainMats[0];
      if (cutMat0) {
        rt.glowMat.uniforms.uCutActive.value = cutMat0.uniforms.uCutActive.value;
        rt.glowMat.uniforms.uCutOriginKm.value.copy(cutMat0.uniforms.uCutOriginKm.value);
        rt.glowMat.uniforms.uCutNormalKm.value.copy(cutMat0.uniforms.uCutNormalKm.value);
      }
      if (rt.casingMat) {
        rt.casingMat.uniforms.uProgress.value = prog;
        rt.casingMat.uniforms.uOpacity.value = op;
        rt.casingMat.uniforms.uFovRad.value = fovRad;
        if (cutMat0) {
          rt.casingMat.uniforms.uCutActive.value = cutMat0.uniforms.uCutActive.value;
          rt.casingMat.uniforms.uCutOriginKm.value.copy(cutMat0.uniforms.uCutOriginKm.value);
          rt.casingMat.uniforms.uCutNormalKm.value.copy(cutMat0.uniforms.uCutNormalKm.value);
        }
      }

      if (rt.trafficMesh) {
        rt.trafficMesh.visible = op > 0.05 && prog > 0.1 && activeCutaway === null;
        if (rt.trafficMesh.visible) {
          const speed = 0.022 * (rt.spec.pulseSpeed ?? 1);
          const shipScale = clamp(cam.distKm * 0.0028, 1.1, 6.2);
          const n = rt.samples.length;
          for (let i = 0; i < rt.trafficOffsets.length; i++) {
            const u = (rt.trafficOffsets[i] + t * speed) % 1;
            if (u > prog) {
              this.dummyObj.scale.set(0, 0, 0);
            } else {
              const fIdx = u * (n - 1);
              const i0 = Math.floor(fIdx);
              const i1 = Math.min(n - 1, i0 + 1);
              const frac = fIdx - i0;
              const p = this.dummyObj.position.lerpVectors(rt.samples[i0], rt.samples[i1], frac);
              p.y += 0.35;
              const dx = rt.samples[i1].x - rt.samples[i0].x;
              const dz = rt.samples[i1].z - rt.samples[i0].z;
              this.dummyObj.rotation.set(0, Math.atan2(dx, dz), 0);
              this.dummyObj.scale.set(shipScale, 1, shipScale);
            }
            this.dummyObj.updateMatrix();
            rt.trafficMesh.setMatrixAt(i, this.dummyObj.matrix);
          }
          rt.trafficMesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    // Update stacked-slab pillars + dampen bloom slightly when close
    let nearPillar = 0;
    for (const pl of this.pillars) {
      const { startSec, growDurSec, fadeOutSec, slabs } = pl.spec;
      const fadeOut = fadeOutSec !== undefined ? 1 - smoothstep(fadeOutSec, fadeOutSec + 0.6, t) : 1;
      const active = t >= startSec - 0.05 && fadeOut > 0.01;
      pl.group.visible = active;
      if (!active) continue;

      const prog = easeOutCubic((t - startSec) / Math.max(0.1, growDurSec));
      const litCount = prog * slabs;
      for (let i = 0; i < slabs; i++) {
        const sMesh = pl.slabs[i];
        const sFrac = clamp(litCount - i, 0, 1);
        sMesh.visible = sFrac > 0.02;
        if (sMesh.visible) {
          sMesh.scale.set(1, sFrac, 1);
          const mats = Array.isArray(sMesh.material) ? sMesh.material : [sMesh.material];
          for (const mat of mats) {
            (mat as THREE.MeshBasicMaterial).opacity = 0.94 * fadeOut;
          }
        }
      }
      const d = this.mapCamera.position.distanceTo(pl.worldPos);
      nearPillar = Math.max(nearPillar, 1 - smoothstep(220, 650, d));
    }
    this.mapBloom.strength = this.theme.bloomStrength * lerp(1.0, 0.58, nearPillar);

    // Update tactical markers
    for (const mk of this.markers) {
      const { startSec, fadeOutSec, style, radiusKm } = mk.spec;
      const fadeIn = smoothstep(startSec, startSec + 0.35, t);
      const fadeOut = fadeOutSec !== undefined ? 1 - smoothstep(fadeOutSec, fadeOutSec + 0.6, t) : 1;
      const op = fadeIn * fadeOut;
      mk.group.visible = op > 0.02;
      if (!mk.group.visible) continue;

      const baseR = radiusKm ?? clamp(cam.distKm * 0.022, 6, 42);
      mk.core.scale.setScalar(clamp(cam.distKm * 0.0048, 2.2, 10));
      (mk.core.material as THREE.MeshBasicMaterial).opacity = 0.95 * op;

      const pulse1 = (t * 0.72) % 1;
      const r1 = style === "chokepoint" ? baseR * (0.45 + pulse1 * 0.75) : baseR * (0.3 + pulse1 * 0.95);
      mk.ring.scale.setScalar(r1);
      (mk.ring.material as THREE.MeshBasicMaterial).opacity = (1 - pulse1) * 0.85 * op;

      if (mk.ring2) {
        const pulse2 = (t * 0.72 + 0.5) % 1;
        mk.ring2.scale.setScalar(baseR * (0.3 + pulse2 * 0.95));
        (mk.ring2.material as THREE.MeshBasicMaterial).opacity = (1 - pulse2) * 0.7 * op;
      }
    }

    // Pulse globe beacon
    const gp = 0.85 + 0.35 * Math.sin(t * 2.6);
    this.globeMarker.scale.setScalar(gp);

    // Composite flat map and/or globe onto output 2D canvas
    outCtx.save();
    outCtx.globalAlpha = 1;
    outCtx.fillStyle = this.theme.spaceBg;
    outCtx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (cam.globeWeight < 0.999) {
      this.mapComposer.render();
      outCtx.globalAlpha = 1;
      outCtx.drawImage(this.glCanvas, 0, 0, VIEW_W, VIEW_H);

      // Soft cinematic aerial Depth-of-Field blur on distant horizon ridges during low flights / cutaway
      const dofStrength = clamp(
        (1 - smoothstep(18, 42, cam.pitchDeg)) * (activeCutaway ? 1.0 : 0.78),
        0,
        1
      ) * (1 - cam.globeWeight);
      if (dofStrength > 0.04 && this.dofCtx) {
        const bw = this.dofCanvas.width;
        const bh = this.dofCanvas.height;
        const blurPx = (2.2 + dofStrength * 4.2).toFixed(1);
        this.dofCtx.clearRect(0, 0, bw, bh);
        this.dofCtx.filter = `blur(${blurPx}px)`;
        this.dofCtx.drawImage(this.glCanvas, 0, 0, bw, bh);
        this.dofCtx.filter = "none";

        // Mask blurred layer softly onto the upper distant horizon (and very subtle lower edge)
        this.dofCtx.globalCompositeOperation = "destination-in";
        const mask = this.dofCtx.createLinearGradient(0, 0, 0, bh);
        mask.addColorStop(0.0, `rgba(0,0,0,${(0.92 * dofStrength).toFixed(3)})`);
        mask.addColorStop(activeCutaway ? 0.44 : 0.34, "rgba(0,0,0,0)");
        mask.addColorStop(0.78, "rgba(0,0,0,0)");
        mask.addColorStop(1.0, `rgba(0,0,0,${(activeCutaway ? 0.0 : 0.32 * dofStrength).toFixed(3)})`);
        this.dofCtx.fillStyle = mask;
        this.dofCtx.fillRect(0, 0, bw, bh);
        this.dofCtx.globalCompositeOperation = "source-over";

        outCtx.globalAlpha = 1;
        outCtx.drawImage(this.dofCanvas, 0, 0, VIEW_W, VIEW_H);
      }
    }

    if (cam.globeWeight > 0.001) {
      this.globeComposer.render();
      outCtx.globalAlpha = cam.globeWeight;
      outCtx.drawImage(this.glCanvas, 0, 0, VIEW_W, VIEW_H);
    }

    // Warm atmosphere dissolve flash between globe and map
    if (cam.globeWeight > 0.02 && cam.globeWeight < 0.98) {
      const flash = Math.sin(Math.PI * cam.globeWeight) * 0.2;
      const [fr, fg, fb] = this.theme.dissolveFlashRgb;
      outCtx.globalAlpha = 1;
      outCtx.fillStyle = `rgba(${fr}, ${fg}, ${fb}, ${flash.toFixed(3)})`;
      outCtx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    outCtx.restore();

    const useGlobeProj = cam.globeWeight > 0.55;
    const projectLonLat = (lon: number, lat: number, elevKm = 0): ProjectedPoint => {
      if (useGlobeProj) {
        const [gx, gy, gz] = lonLatToSphere(lon, lat, GLOBE_R + elevKm + 12);
        const v = new THREE.Vector3(gx, gy, gz);
        // Backface cull on sphere
        const toCam = this.globeCamera.position.clone().sub(v).normalize();
        if (v.clone().normalize().dot(toCam) < 0.05) {
          return { x: -999, y: -999, visible: false, depth: 2 };
        }
        return this.projectPoint(v, this.globeCamera);
      }
      const [lx, lz] = lonLatToLocalKm(lon, lat, this.sceneSpec.refLon, this.sceneSpec.refLat);
      return this.projectPoint(new THREE.Vector3(lx, elevKm, lz), this.mapCamera);
    };

    const projectLocalKm = (x: number, y: number, z: number): ProjectedPoint =>
      this.projectPoint(new THREE.Vector3(x, y, z), this.mapCamera);

    return { t, cam, activeCutaway, projectLonLat, projectLocalKm };
  }

  public dispose(): void {
    this.renderer.dispose();
  }
}
