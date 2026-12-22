/**
 * Custom GLSL shaders for `map-atlas` (v3 — Cinematic Editorial Minimal).
 *
 * - Mode 1 (uIsProcedural = 0): Photorealistic warm-graded Sentinel-2 terrain with
 *   sculptural 3.4x relief, ZERO hard coastline outlines, organic shallow-teal bathymetry,
 *   cool-slate atmospheric haze, and seamless soft-feathered LOD blending.
 * - Mode 2 (uIsProcedural = 1): Refined matte-basalt & brushed-gold architectural relief.
 * - Routes: Razor-thin ~2px luminous filaments (selective HDR bloom only on data).
 */

export const TERRAIN_VERTEX_SHADER = /* glsl */ `
  uniform sampler2D uHeightTex;
  uniform float uLandExag;
  uniform float uSeaExag;
  uniform float uYOffset;
  uniform vec2 uLonRange;
  uniform vec2 uLatRange;

  varying vec2 vUv;
  varying float vElevM;
  varying vec3 vWorldPos;
  varying vec2 vLonLat;

  void main() {
    vUv = uv;
    vec2 hUv = vec2(uv.x, 1.0 - uv.y);
    float elevM = texture2D(uHeightTex, hUv).r;
    vElevM = elevM;

    float dispKm = elevM >= 0.0
      ? (elevM / 1000.0) * uLandExag
      : (elevM / 1000.0) * uSeaExag;

    vec3 pos = position;
    pos.y += dispKm + uYOffset;

    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;

    vLonLat = vec2(
      mix(uLonRange.x, uLonRange.y, uv.x),
      mix(uLatRange.x, uLatRange.y, uv.y)
    );

    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const TERRAIN_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uHeightTex;
  uniform sampler2D uAlbedoTex;
  uniform sampler2D uShadowTex;
  uniform sampler2D uCoastTex;

  uniform vec2 uTexelSize;
  uniform vec2 uSizeKm;
  uniform float uLandExag;
  uniform float uIsProcedural;
  uniform float uFeatherEdge;
  uniform float uTime;
  uniform vec3 uSunDir;

  // Skin palette
  uniform vec3 uSeaDeep;
  uniform vec3 uSeaMid;
  uniform vec3 uSeaShallow;
  uniform vec3 uCoastRim;
  uniform vec3 uLandLow;
  uniform vec3 uLandMid;
  uniform vec3 uLandPeak;
  uniform float uSatColorMix;
  uniform vec3 uContourLand;
  uniform vec3 uContourSea;
  uniform vec3 uGraticule;
  uniform vec3 uPrimaryGlow;
  uniform vec3 uFogColor;
  uniform float uCamDistKm;

  // Optional hole discard for wide LOD (unused when fine LOD feathers cleanly)
  uniform float uHasHole;
  uniform vec4 uHoleLonLat;

  // Cutaway clipping plane
  uniform float uCutActive;
  uniform vec2 uCutOriginKm;
  uniform vec2 uCutNormalKm;

  varying vec2 vUv;
  varying float vElevM;
  varying vec3 vWorldPos;
  varying vec2 vLonLat;

  float contourLine(float val, float interval, float widthPx) {
    float scaled = val / interval;
    float f = abs(fract(scaled - 0.5) - 0.5);
    float df = max(fwidth(scaled), 1e-5);
    return 1.0 - smoothstep(0.0, df * widthPx, f);
  }

  void main() {
    if (uHasHole > 0.5) {
      float m = 0.25;
      if (
        vLonLat.x > uHoleLonLat.x + m &&
        vLonLat.x < uHoleLonLat.z - m &&
        vLonLat.y > uHoleLonLat.y + m &&
        vLonLat.y < uHoleLonLat.w - m
      ) {
        discard;
      }
    }

    if (uCutActive > 0.5) {
      if (dot(vWorldPos.xz - uCutOriginKm, uCutNormalKm) < 0.0) {
        discard;
      }
    }

    vec2 hUv = vec2(vUv.x, 1.0 - vUv.y);
    float elevM = texture2D(uHeightTex, hUv).r;
    vec3 satRgb = texture2D(uAlbedoTex, vUv).rgb;
    float bakedShadow = texture2D(uShadowTex, hUv).r;
    vec3 coast = texture2D(uCoastTex, hUv).rgb;

    // Soft natural photographic land-sea mask (no razor vector step)
    float landMask = smoothstep(0.22, 0.78, coast.r);
    float shoreProx = coast.g;
    float depthNorm = coast.b;

    // Restrained sculptural analytic normal (never spiky)
    float hL = texture2D(uHeightTex, hUv - vec2(uTexelSize.x, 0.0)).r;
    float hR = texture2D(uHeightTex, hUv + vec2(uTexelSize.x, 0.0)).r;
    float hU = texture2D(uHeightTex, hUv - vec2(0.0, uTexelSize.y)).r;
    float hD = texture2D(uHeightTex, hUv + vec2(0.0, uTexelSize.y)).r;

    float cellX = uSizeKm.x * uTexelSize.x * 1000.0;
    float cellZ = uSizeKm.y * uTexelSize.y * 1000.0;
    float normalExag = max(uLandExag, 2.8) * (uIsProcedural < 0.5 ? 1.25 : 1.75);
    float gx = ((hR - hL) * normalExag) / max(2.0 * cellX, 1.0);
    float gz = ((hD - hU) * normalExag) / max(2.0 * cellZ, 1.0);

    // Subtle organic micro-bump from Sentinel-2 texture
    float satLuma = dot(satRgb, vec3(0.299, 0.587, 0.114));
    if (uIsProcedural < 0.5 && landMask > 0.25) {
      gx += dFdx(satLuma) * 0.55 * landMask;
      gz += dFdy(satLuma) * 0.55 * landMask;
    }

    vec3 N = normalize(vec3(-gx, 1.0, -gz));
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Gentle valley ambient occlusion
    float avgH = 0.25 * (hL + hR + hU + hD);
    float ao = clamp(1.0 - max(avgH - elevM, 0.0) / 180.0, 0.65, 1.0);

    float ndl = clamp(dot(N, L), 0.0, 1.0);
    float slope = 1.0 - N.y;
    float shadowFactor = mix(0.40, 1.0, bakedShadow);

    // Classic warm low-sun key + cool slate-blue sky fill
    vec3 sunTint = vec3(1.14, 1.01, 0.84);
    vec3 skyFill = vec3(0.38, 0.45, 0.56);
    vec3 lighting = (skyFill * (0.62 + 0.38 * N.y) + sunTint * ndl * 1.15 * shadowFactor) * ao;

    float elevNorm = clamp(log(1.0 + max(elevM, 0.0) / 220.0) / log(1.0 + 3400.0 / 220.0), 0.0, 1.0);
    vec3 landRamp = mix(uLandLow, uLandMid, smoothstep(0.0, 0.48, elevNorm));
    landRamp = mix(landRamp, uLandPeak, smoothstep(0.42, 0.96, elevNorm));

    vec3 col;

    if (uIsProcedural < 0.5) {
      // === MODE 1: PHOTOGRAPHIC AERIAL SATELLITE RELIEF (NO HARD OUTLINES) ===
      // Warm-graded muted documentary Sentinel-2 imagery
      vec3 satSoft = pow(max(satRgb, vec3(0.001)), vec3(0.92)) * 1.18;
      vec3 satMuted = mix(vec3(satLuma * 1.08), satSoft, 0.48);
      satMuted *= vec3(1.08, 0.99, 0.86); // gentle warm editorial grade
      vec3 landAlbedo = mix(landRamp, satMuted * 0.78 + landRamp * 0.24, uSatColorMix);
      vec3 landCol = landAlbedo * lighting;

      // Subtle warm sandstone rim only on gently lit ridges
      float ridgeRim = smoothstep(0.12, 0.48, slope) * ndl * shadowFactor;
      landCol += vec3(0.88, 0.76, 0.58) * ridgeRim * 0.20;

      // Whisper-quiet topographic contours (barely visible, accentuates precision)
      float cFade = 1.0 - smoothstep(1000.0, 2200.0, uCamDistKm);
      float cMaj = contourLine(max(elevM, 0.0), 500.0, 0.8) * 0.06;
      landCol = mix(landCol, uContourLand, cMaj * cFade);

      // Calm natural bathymetric sea (soft shallow teal -> deep obsidian-navy)
      vec3 seaCol = mix(uSeaShallow, uSeaMid, smoothstep(0.0, 0.44, depthNorm));
      seaCol = mix(seaCol, uSeaDeep, smoothstep(0.36, 0.94, depthNorm));
      // Organic coastal shallow shoal bleed using real Sentinel-2 imagery
      seaCol = mix(seaCol, uSeaShallow * 1.24, pow(shoreProx, 1.35) * 0.58);
      seaCol += satMuted * pow(shoreProx, 1.9) * 0.16;

      // Very restrained, high-roughness sea sheen (no plastic specular or cheesy ripples)
      vec3 H = normalize(L + V);
      float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), H), 0.0), 18.0) * 0.045;
      seaCol += sunTint * spec * (0.5 + 0.5 * bakedShadow);

      // Whisper-quiet 100m bathymetric contour
      float depthM = max(-elevM, 0.0);
      float csMaj = contourLine(depthM, 100.0, 0.75) * 0.06;
      seaCol = mix(seaCol, uContourSea, csMaj * cFade * (1.0 - shoreProx * 0.5));

      // Natural soft land-sea transition — ZERO drawn coastline outline!
      col = mix(seaCol, landCol, landMask);

      // Ultra-subtle lat/lon graticule
      float gStep = uCamDistKm > 1100.0 ? 5.0 : 2.0;
      float grat = max(contourLine(vLonLat.x, gStep, 0.7), contourLine(vLonLat.y, gStep, 0.7));
      col = mix(col, uGraticule, grat * (1.0 - landMask * 0.8) * 0.055);

    } else {
      // === MODE 2: REFINED ARCHITECTURAL BASALT & BRUSHED-GOLD RELIEF ===
      float stepElev = floor(max(elevM, 0.0) / 220.0) / 14.0;
      vec3 basalt = mix(vec3(0.085, 0.092, 0.105), vec3(0.21, 0.22, 0.24), clamp(stepElev, 0.0, 1.0));
      vec3 landCol = basalt * (0.54 + 0.78 * ndl * shadowFactor) * ao;

      float cFade = 1.0 - smoothstep(1800.0, 3600.0, uCamDistKm);
      float cMin = contourLine(max(elevM, 0.0), 180.0, 0.75) * 0.16;
      float cMaj = contourLine(max(elevM, 0.0), 600.0, 1.15) * 0.50;
      landCol = mix(landCol, vec3(0.55, 0.57, 0.62), cMin * cFade);
      landCol = mix(landCol, uPrimaryGlow * 0.78, cMaj * cFade);

      float depthM = max(-elevM, 0.0);
      float seaStep = floor(depthNorm * 8.0) / 8.0;
      vec3 seaCol = mix(vec3(0.08, 0.14, 0.19), vec3(0.03, 0.05, 0.08), seaStep);
      float csMaj = contourLine(depthM, 150.0, 0.9) * 0.22;
      seaCol = mix(seaCol, uCoastRim * 0.75, csMaj * cFade);

      float gStep = uCamDistKm > 1100.0 ? 4.0 : 1.0;
      float grat = max(contourLine(vLonLat.x, gStep, 0.75), contourLine(vLonLat.y, gStep, 0.75));
      seaCol = mix(seaCol, uGraticule, grat * 0.16);

      col = mix(seaCol, landCol, landMask);

      // Delicate thin coastline hairline for architectural model mode only
      float coastLine = 1.0 - smoothstep(0.0, max(fwidth(coast.r), 0.015) * 1.15, abs(coast.r - 0.5));
      col = mix(col, mix(uPrimaryGlow, vec3(0.92, 0.89, 0.82), 0.65), coastLine * 0.42);
    }

    // Soft cool-slate atmospheric horizon haze (classic documentary warm-key / cool-haze depth)
    float viewDist = length(cameraPosition - vWorldPos);
    float fogStart = uCamDistKm * 1.05;
    float fogEnd = uCamDistKm * 3.6 + 420.0;
    float fogFactor = smoothstep(fogStart, fogEnd, viewDist) * 0.86;
    col = mix(col, uFogColor, fogFactor);

    // Smooth edge feathering so fine LOD melts seamlessly into wide LOD (zero rectangular seam)
    float alpha = 1.0;
    if (uFeatherEdge > 0.001) {
      float ex = smoothstep(0.0, uFeatherEdge, vUv.x) * smoothstep(0.0, uFeatherEdge, 1.0 - vUv.x);
      float ey = smoothstep(0.0, uFeatherEdge, vUv.y) * smoothstep(0.0, uFeatherEdge, 1.0 - vUv.y);
      alpha = ex * ey;
    }

    col = clamp(col, 0.0, 0.84);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const GLOBE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const GLOBE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uWorldAlbedo;
  uniform sampler2D uWorldMask;
  uniform vec3 uSunDir;
  uniform vec3 uSeaDeep;
  uniform vec3 uSeaShallow;
  uniform vec3 uLandLow;
  uniform vec3 uLandPeak;
  uniform vec3 uCoastRim;
  uniform vec3 uGraticule;
  uniform vec3 uAtmosphere;
  uniform vec3 uFocusDir;
  uniform vec3 uPrimaryGlow;
  uniform float uIsProcedural;

  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  float gridLine(float v, float stepVal) {
    float s = v / stepVal;
    float f = abs(fract(s - 0.5) - 0.5);
    return 1.0 - smoothstep(0.0, max(fwidth(s), 1e-4) * 0.85, f);
  }

  void main() {
    vec3 N = normalize(vNormalW);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    vec3 mask = texture2D(uWorldMask, vUv).rgb;
    vec3 sat = texture2D(uWorldAlbedo, vUv).rgb;
    float land = smoothstep(0.22, 0.78, mask.r);
    float shore = mask.g;
    float luma = dot(sat, vec3(0.299, 0.587, 0.114));

    vec3 sea = mix(uSeaDeep, uSeaShallow, shore * 0.55 + (1.0 - mask.b) * 0.22);
    vec3 landCol = mix(uLandLow, uLandPeak, clamp(luma * 1.45, 0.0, 1.0));
    if (uIsProcedural < 0.5) {
      vec3 satMuted = mix(vec3(luma * 1.05), sat, 0.52) * vec3(1.06, 0.98, 0.86);
      landCol = mix(landCol, satMuted * 0.92, 0.68);
    }

    vec3 base = mix(sea, landCol, land);
    if (uIsProcedural > 0.5) {
      float coastLine = 1.0 - smoothstep(0.0, max(fwidth(mask.r), 0.015) * 1.15, abs(mask.r - 0.5));
      base = mix(base, mix(uPrimaryGlow, vec3(0.92, 0.89, 0.82), 0.6), coastLine * 0.42);
    }

    // Whisper-subtle 15° graticule
    float lonDeg = vUv.x * 360.0 - 180.0;
    float latDeg = (vUv.y - 0.5) * 180.0;
    float grat = max(gridLine(lonDeg, 15.0), gridLine(latDeg, 15.0)) * (1.0 - land * 0.75);
    base = mix(base, uGraticule, grat * (uIsProcedural > 0.5 ? 0.16 : 0.06));

    // Soft day/night terminator
    float ndl = dot(N, L);
    float day = smoothstep(-0.28, 0.42, ndl);
    float twilightD = (ndl + 0.04) * 6.5;
    float twilight = exp(-(twilightD * twilightD)) * 0.09;
    vec3 col = base * mix(0.24, 1.26, day) + vec3(0.88, 0.58, 0.32) * twilight;

    // Very subtle focus warmth near target region
    float focusDot = max(dot(N, normalize(uFocusDir)), 0.0);
    col += uPrimaryGlow * pow(focusDot, 90.0) * 0.09;

    // Delicate inner Fresnel atmospheric rim
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
    col += uAtmosphere * fresnel * mix(0.20, 0.56, day);

    gl_FragColor = vec4(clamp(col, 0.0, 0.86), 1.0);
  }
`;

export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSunDir;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float intensity = pow(clamp(0.60 - dot(N, V), 0.0, 1.0), 3.8);
    float sunBias = 0.45 + 0.55 * smoothstep(-0.35, 0.45, dot(N, normalize(uSunDir)));
    gl_FragColor = vec4(uColor * intensity * sunBias * 1.08, intensity * sunBias * 0.68);
  }
`;

export const ROUTE_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aPrev;
  attribute vec3 aNext;
  attribute float aSide;
  attribute float aAlong;
  attribute float aDistKm;

  uniform float uWidthKm;
  uniform float uMinPx;
  uniform float uResolutionY;
  uniform float uFovRad;
  uniform float uIsCasing;

  varying float vSide;
  varying float vAlong;
  varying float vDistKm;
  varying float vViewDist;
  varying vec2 vWorldXZ;

  void main() {
    vSide = aSide;
    vAlong = aAlong;
    vDistKm = aDistKm;

    vec3 tangent = aNext - aPrev;
    tangent.y = 0.0;
    float tLen = length(tangent);
    vec3 dir = tLen > 1e-5 ? tangent / tLen : vec3(1.0, 0.0, 0.0);
    vec3 right = vec3(-dir.z, 0.0, dir.x);

    vec4 centerW = modelMatrix * vec4(position, 1.0);
    float viewDist = length(cameraPosition - centerW.xyz);
    vViewDist = viewDist;

    float kmPerPx = (2.0 * viewDist * tan(uFovRad * 0.5)) / max(uResolutionY, 1.0);
    float minKm = uMinPx * kmPerPx;
    float halfW = max(uWidthKm, minKm) * 0.5;
    if (uIsCasing > 0.5) {
      halfW *= 2.15;
    }

    vec3 displaced = position + right * (aSide * halfW);
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vWorldXZ = wp.xz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const ROUTE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uGlowColor;
  uniform vec3 uCoreColor;
  uniform float uProgress;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uPulseSpeed;
  uniform float uDashed;
  uniform float uIsCasing;
  uniform vec3 uCasingColor;

  uniform float uCutActive;
  uniform vec2 uCutOriginKm;
  uniform vec2 uCutNormalKm;

  varying float vSide;
  varying float vAlong;
  varying float vDistKm;
  varying float vViewDist;
  varying vec2 vWorldXZ;

  void main() {
    if (vAlong > uProgress || uOpacity <= 0.001) discard;
    if (uCutActive > 0.5 && dot(vWorldXZ - uCutOriginKm, uCutNormalKm) < 0.0) discard;

    float d = abs(vSide);

    if (uIsCasing > 0.5) {
      float mask = 1.0 - smoothstep(0.55, 1.0, d);
      float headFade = 1.0 - smoothstep(uProgress - 0.015, uProgress, vAlong);
      gl_FragColor = vec4(uCasingColor, mask * headFade * uOpacity * 0.72);
      return;
    }

    float dashMask = 1.0;
    if (uDashed > 0.5) {
      float cycle = fract(vDistKm / 42.0 - uTime * 0.14);
      float dash = smoothstep(0.0, 0.08, cycle) * (1.0 - smoothstep(0.50, 0.58, cycle));
      float altSolid = smoothstep(1600.0, 3000.0, vViewDist);
      dashMask = mix(dash, 0.80, altSolid);
    }

    // Razor-thin precision luminous filament (refined, NOT a thick neon tube)
    float filament = exp(-d * d * 42.0);
    float core = exp(-d * d * 12.0);
    float halo = exp(-d * d * 2.6) * 0.30;

    // Delicate flowing pulse nodes
    float wave = 0.5 + 0.5 * sin(vAlong * 32.0 - uTime * uPulseSpeed * 3.6);
    float pulse = pow(wave, 8.0) * 0.85;

    float headDist = max(0.0, uProgress - vAlong);
    float headBoost = (uProgress < 0.995) ? exp(-headDist * 55.0) * 1.45 : 0.0;

    vec3 col = uGlowColor * (halo + core * 0.75 + pulse) + uCoreColor * (filament * 1.12 + core * 0.25 + headBoost);
    float alpha = clamp((filament + core * 0.65 + halo) * dashMask * uOpacity, 0.0, 1.0);

    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

export const CUTAWAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelMatrix * vec4(position, 1.0);
  }
`;

export const CUTAWAY_FRAGMENT_SHADER = /* glsl */ `
  void main() {
    discard;
  }
`;
