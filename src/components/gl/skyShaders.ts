/**
 * 7-Layer Interleaved Hybrid 2.5D Illustrated Cloudscape & Atmospheric WebGL Shaders for Nº 02 · Langit (1 OGL context).
 *
 * Hero (01 · Sekarang) — 7-Layer Interleaved Hybrid 2.5D Illustrated Cloudscape (<= 8 WebGL1 texture units):
 * - Procedural Rayleigh/Mie sky dome + visible glowing Solar Orb & corona (pixel-locked to draggable
 *   Solar Dome handle, naturally occluded behind clouds) + twinkling stars + 3D phased crescent Moon
 * - 7 high-resolution halo-free WebP layers composited in interleaved back-to-front depth:
 *   1) uTexUpper (3-slot addressable floating cumulus atlas) driving 5 independent rightward-drifting
 *      clouds interleaved across 4 distinct Z-depths (behind Far Ridge, between Far & Mid, 1 layer
 *      IN FRONT of Mid towers, and between Mid-Front & Near pillows!)
 *   2) uTexFar: distant sunlit cumulus horizon range (deep aerial perspective)
 *   3) uTexMid + uTexDepth: monumental cloudscape with 2-tap 2.5D depth-map displacement & UV breathing
 *   4) uTexMidFront: rolling sculptural mid-foreground swells
 *   5) uTexNear: close foreground corner pillows (+16% downward overscan bleed -> zero bottom offside!)
 *   6) uTexExtremeNear: ultra-close soft-DOF shadowed outer corner framing (+16% downward bleed)
 * - Reversible "Membelah Awan & Terbang Menembus" (Cloud-Parting + 3D Dolly Dive) scroll choreography:
 *   Layers 6 & 7 smoothly part outward left & right while zooming gently forward on scroll-down,
 *   melting seamlessly into 02 · Cahaya cotton rag — and sweeping smoothly back together on scroll-up.
 * - Dynamic Time-of-Day Shader Relighting (DAWN, NOON, DUSK, NIGHT) at locked 60 FPS with ZERO stippling.
 *
 * Ascent (04 · Lepas -> 08 · Termosfer, 0 -> 100 km):
 * - 04 · Lepas: true 3D perspective Z-depth cloud decks rushing smoothly past the lens
 * - 05 · Troposfer: sunlit volumetric cumulus layers gliding in deep vertical parallax
 * - 06 · Stratosfer: deepening cobalt zenith + shimmering 20-35 km ozone UV veil
 * - 07 · Mesosfer: indigo void, glowing 82 km noctilucent ice ripples, sporadic meteors
 * - 08 · Termosfer: razor-still vacuum stars, cursor-deflected aurora curtains (uKp + uPointer),
 *   detached 90 km green airglow arc, curved blue Earth limb, and uReturnBlend smooth dissolve.
 */

export const skyVertex = /* glsl */ `
attribute vec2 position;
attribute vec2 uv;
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

export const skyFragment = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform vec2 uViewport;
uniform float uTime;
uniform float uAltitude;     // 0 .. 100000 metres
uniform float uHeroMode;     // 1.0 in 01 · Sekarang, 0.0 during 04..08 ascent
uniform float uHeroScroll;   // 0.0 .. 1.2 vertical scroll depth separation inside Hero
uniform float uRelease;      // 0.0 .. 1.0 in 04 · Lepas
uniform float uReturnBlend;  // 0.0 .. 1.0 as 09 · Kembali rises into bottom of viewport
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uSunDisc;
uniform vec2 uSunUv;         // normalized screen UV of draggable sun
uniform float uSunEl;        // solar elevation in degrees (-90 .. +90)
uniform float uMoonPhase;    // 0..1 synodic lunar phase
uniform float uCloud;        // 0 .. 1 surface cloud cover
uniform vec2 uWind;          // normalized surface wind drift vector
uniform float uScrollY;
uniform float uTier;         // 0.0 low, 1.0 mid, 2.0 high
uniform float uKp;           // 1.0 .. 9.0 geomagnetic aurora storm index
uniform float uReduced;      // 1.0 under prefers-reduced-motion / ?motion=reduce
uniform vec2 uPointer;       // smooth normalized pointer UV [0..1]
uniform vec4 uGusts[8];           // xy = UV, z = start time, w = strength
uniform vec4 uClickMeteor;        // xy = start UV, z = trigger time, w = travel angle (rad)
uniform sampler2D uTexFar;         // 1600x560 distant horizon cumulus range (RGBA)
uniform sampler2D uTexUpper;       // 1800x420 3-slot isolated floating cumulus sprite atlas (RGBA)
uniform sampler2D uTexMid;         // 1600x900 creamy illustrated main cumulus cloudscape (RGBA)
uniform sampler2D uTexDepth;       // 800x450 silky 2.5D depth map for displacement parallax
uniform sampler2D uTexMidFront;    // 1600x600 rolling mid-front cumulus swells (RGBA)
uniform sampler2D uTexNear;        // 1600x520 close foreground corner cumulus pillows (RGBA)
uniform sampler2D uTexExtremeNear; // 1600x500 ultra-close soft-DOF corner framing clouds (RGBA)
uniform float uTexReady;           // smooth 0 -> 1 fade once all 7 textures finish loading

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  v += amp * vnoise(p);
  p = p * 2.03 + vec2(17.1, 9.2);
  amp *= 0.5;
  v += amp * vnoise(p);
  if (uTier > 0.5) {
    p = p * 2.02 + vec2(7.4, 21.8);
    amp *= 0.5;
    v += amp * vnoise(p);
  }
  if (uTier > 1.5) {
    p = p * 2.04 + vec2(13.7, 5.1);
    amp *= 0.5;
    v += amp * vnoise(p);
  }
  return v;
}

/** Smooth billowing 2D cloud heightfield used by ascent zones (04 · Lepas & 05 · Troposfer). */
float cloudHeight(vec2 p, float t) {
  vec2 warp = vec2(
    fbm(p * 0.65 + vec2(t * 0.018, -t * 0.012)),
    fbm(p * 0.65 + vec2(4.2 - t * 0.014, 7.1 + t * 0.016))
  );
  float base = fbm(p + (warp - 0.5) * 0.85);
  float billows = 1.0 - abs(vnoise(p * 1.9 + warp * 0.5) * 2.0 - 1.0);
  return mix(base, base * 0.72 + billows * 0.34, 0.45);
}

// ---------- Hybrid 2.5D Illustrated Cloudscape Helpers ----------

/** Aspect-preserving cover UV with safe overscan zoom so 2.5D parallax never exposes edges. */
vec2 coverUv(vec2 uv, float viewAspect, float texAspect, float zoom) {
  vec2 s = vec2(1.0);
  if (viewAspect > texAspect) {
    s.y = texAspect / viewAspect;
  } else {
    s.x = viewAspect / texAspect;
  }
  return (uv - 0.5) * s / zoom + 0.5;
}

/**
 * Samples one independent rightward-drifting floating cumulus cloud from the 3-slot sprite atlas
 * (1800x420 -> three isolated 600x420 cells) so drifters can interleave freely across ANY Z-depth!
 */
vec4 sampleDrifterSlot(
  sampler2D atlas,
  vec2 uv,
  float aspect,
  float slotIdx,
  float xPhase,
  float yCenter,
  float boxH,
  float driftSpeed,
  vec2 camShift,
  float bobPhase,
  float anim,
  float sEase,
  float scrollLift,
  float scrollPart,
  float scrollZoom,
  float flipX,
  vec2 swirlAmt
) {
  float loopSpan = 1.58;
  float travel = (uTime * driftSpeed + uWind.x * uTime * driftSpeed * 0.20) * anim;
  float cx = fract(xPhase + travel) * loopSpan - 0.29;

  // Outward scroll-parting + subtle 3D forward perspective zoom
  float side = cx >= 0.5 ? 1.0 : -1.0;
  float sideWeight = smoothstep(0.03, 0.26, abs(cx - 0.5));
  float zoom = 1.0 + scrollZoom * sEase;
  float curCx = (cx - 0.5) * zoom + 0.5 + side * sideWeight * scrollPart * sEase - camShift.x;
  float curCy = (yCenter - 0.48) * zoom + 0.48 + scrollLift * sEase - camShift.y
              + sin(uTime * 0.28 + bobPhase) * 0.0055 * anim;

  float boxW = (boxH * 1.42857 * zoom) / max(0.55, aspect);
  float curH = boxH * zoom;

  vec2 localUv = vec2(
    (uv.x - (curCx - boxW * 0.5) + swirlAmt.x) / boxW,
    (uv.y - (curCy - curH * 0.5) + swirlAmt.y) / curH
  );

  if (localUv.x <= 0.01 || localUv.x >= 0.99 || localUv.y <= 0.01 || localUv.y >= 0.99) {
    return vec4(0.0);
  }

  float lx = flipX > 0.5 ? (1.0 - localUv.x) : localUv.x;
  float atlasU = (slotIdx + clamp(lx, 0.015, 0.985)) / 3.0;
  return texture2D(atlas, vec2(atlasU, localUv.y));
}

/**
 * Anti-offside bottom-anchored cloud layer sampler with +14..16% downward overscan bleed
 * (NEVER exposes a PNG bottom edge even at extreme mouse-down!) plus optional seamless
 * dual-wing rigid-body Cloud-Parting curtain + 3D perspective dolly zoom on scroll.
 */
vec4 sampleBottomCloudLayer(
  sampler2D tex,
  vec2 uv,
  float viewAspect,
  float texAspect,
  float layerTop,
  float bottomBleed,
  float baseZoomX,
  vec2 camShift,
  vec2 bobOffset,
  vec2 swirlAmt,
  float sEase,
  float diveZoom,
  float scrollLiftY,
  float partAmt
) {
  float zoom = 1.0 + diveZoom * sEase;
  float vRaw = (uv.y / max(0.01, layerTop * zoom)) * (1.0 - bottomBleed) + bottomBleed;
  float vFinal = vRaw + camShift.y + bobOffset.y + scrollLiftY * sEase + swirlAmt.y;

  // Never cull the bottom edge (clamp cleanly to >= 0.002); only cull transparent sky above the crests
  if (vFinal >= 0.996) return vec4(0.0);
  float vClamped = max(0.002, vFinal);

  float stripAspect = viewAspect / max(0.01, layerTop);
  float xFit = min(1.0, stripAspect / texAspect);
  float uBase = (uv.x - 0.5) * xFit / (baseZoomX * zoom) + 0.5 + camShift.x + bobOffset.x + swirlAmt.x;

  // Seamless rigid-body Dual-Wing Cloud-Parting Curtain (at split == 0: wL + wR == 1.0 identically -> zero seam!)
  if (partAmt > 0.001 && sEase > 0.001) {
    float split = partAmt * sEase;
    float uL = uBase + split;
    float uR = uBase - split;

    float wL = 1.0 - smoothstep(0.44, 0.56, uL);
    float wR = smoothstep(0.44, 0.56, uR);

    vec4 cL = (uL > 0.002 && uL < 0.998 && wL > 0.002) ? texture2D(tex, vec2(uL, vClamped)) : vec4(0.0);
    vec4 cR = (uR > 0.002 && uR < 0.998 && wR > 0.002) ? texture2D(tex, vec2(uR, vClamped)) : vec4(0.0);

    float aL = cL.a * wL;
    float aR = cR.a * wR;
    float aSum = clamp(aL + aR, 0.0, 1.0);
    if (aSum <= 0.002) return vec4(0.0);
    vec3 rgbMix = (cL.rgb * aL + cR.rgb * aR) / max(0.002, aSum);
    return vec4(rgbMix, aSum);
  }

  return texture2D(tex, vec2(clamp(uBase, 0.002, 0.998), vClamped));
}

/**
 * Dynamic Time-of-Day Shader Relighting for creamy illustrated cloud plates:
 * Remaps intrinsic sculptural luminance + warmth cleanly across DAWN, NOON, DUSK, and NIGHT,
 * plus directional sun/moon glow, translucent edge rim-light, and aerial horizon perspective.
 */
vec3 relightCloudLayer(
  vec4 tex,
  float depth,
  float daylight,
  float twilight,
  float nightAmt,
  float lightProx,
  float sideBias,
  vec3 horizonTint,
  vec3 rimTint,
  float hazeStrength
) {
  // Intrinsic sculptural tone from the illustrated plate (bright warm peaks vs deep cool shadows)
  float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
  float warmCue = clamp((tex.r - tex.b) * 2.1 + 0.38, 0.0, 1.0);
  float shade = clamp(lum * 0.76 + warmCue * 0.28, 0.0, 1.0);
  // Subtle directional shift as the user drags the sun east <-> west
  shade = clamp(shade + sideBias * 0.08 + lightProx * 0.10 * (1.0 - nightAmt * 0.45), 0.0, 1.0);

  // 3-stop mineral palettes per hour: rich velvety shadows -> sculpted midtones -> creamy sunlit peaks
  vec3 shDay   = vec3(0.185, 0.285, 0.445);
  vec3 mdDay   = vec3(0.545, 0.640, 0.755);
  vec3 hiDay   = vec3(0.935, 0.925, 0.900);

  vec3 shDusk  = vec3(0.115, 0.138, 0.242);
  vec3 mdDusk  = vec3(0.455, 0.425, 0.520);
  vec3 hiDusk  = vec3(0.980, 0.865, 0.705);

  vec3 shNight = vec3(0.032, 0.056, 0.132);
  vec3 mdNight = vec3(0.145, 0.222, 0.378);
  vec3 hiNight = vec3(0.615, 0.735, 0.905);

  vec3 shCol = mix(shNight, shDay, daylight);
  shCol = mix(shCol, shDusk, twilight * 0.94);

  vec3 mdCol = mix(mdNight, mdDay, daylight);
  mdCol = mix(mdCol, mdDusk, twilight * 0.94);

  vec3 hiCol = mix(hiNight, hiDay, daylight);
  hiCol = mix(hiCol, hiDusk, twilight * 0.94);

  // Smooth 3-stop tonal remapping preserving every painterly brush fold
  vec3 graded = shade < 0.52
    ? mix(shCol, mdCol, smoothstep(0.06, 0.52, shade))
    : mix(mdCol, hiCol, smoothstep(0.50, 0.96, shade));

  // Blend 28% of original nuanced painterly pigment during dusk/golden hour for extra richness
  graded = mix(graded, tex.rgb * mix(vec3(0.96, 0.95, 0.98), vec3(1.04, 0.97, 0.88), twilight), twilight * 0.30);

  // Subsurface golden/silver rim-light along translucent alpha silhouettes facing the Sun / Moon
  float edgeBand = smoothstep(0.06, 0.50, tex.a) * (1.0 - smoothstep(0.52, 0.96, tex.a));
  float rimAmt = (edgeBand * 0.85 + pow(shade, 2.4) * 0.32) * (0.28 + 0.72 * lightProx);
  graded += rimTint * rimAmt * mix(0.26, 0.46, twilight + (1.0 - nightAmt) * 0.25);

  // Soft atmospheric horizon perspective blends distant ridges seamlessly into the sky dome
  float farHaze = (1.0 - smoothstep(0.04, 0.44, depth)) * hazeStrength;
  graded = mix(graded, horizonTint, farHaze);

  return clamp(graded, 0.0, 1.0);
}

/** Interactive expanding atmospheric wind eddies (swirl displacement in UV space). */
vec2 gustWarp(vec2 uv, float aspect) {
  vec2 acc = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    vec4 g = uGusts[i];
    float age = uTime - g.z;
    if (age < 0.0 || age > 3.6 || g.w <= 0.01) continue;
    vec2 d = vec2((uv.x - g.x) * aspect, uv.y - g.y);
    float dist = length(d) + 0.0001;
    float ring = dist - age * 0.24;
    float env = exp(-ring * ring * 64.0) * (1.0 - age / 3.6) * g.w;
    vec2 tang = vec2(-d.y, d.x) / dist;
    vec2 rad = d / dist;
    acc += (tang * 0.68 + rad * 0.42) * env * 0.16;
  }
  return acc;
}

float starField(vec2 uv, float aspect, float twinkleAmt, float densityScale) {
  vec2 grid = vec2(uv.x * aspect, uv.y) * densityScale;
  vec2 id = floor(grid);
  vec2 f = fract(grid) - 0.5;
  float rnd = hash21(id);
  if (rnd < 0.966) return 0.0;

  vec2 jitter = vec2(hash21(id + 11.3), hash21(id + 27.9)) - 0.5;
  float d = length(f - jitter * 0.65);
  float core = smoothstep(0.088, 0.0, d);

  float phase = hash21(id + 51.7) * 6.28318;
  float rate = 1.4 + hash21(id + 73.1) * 2.4;
  float shimmer = 1.0 - twinkleAmt * (0.36 * (0.5 + 0.5 * sin(uTime * rate + phase)));
  float brightness = mix(0.45, 1.0, hash21(id + 91.2));
  return core * shimmer * brightness;
}

float sporadicMeteor(vec2 uv, float aspect, float time, float period) {
  float cycle = floor(time / period);
  float localT = fract(time / period);
  if (localT > 0.075) return 0.0;

  float p = localT / 0.075;
  float rx = hash21(vec2(cycle, 13.7));
  float ry = hash21(vec2(cycle, 47.2));
  float dir = rx > 0.5 ? -1.0 : 1.0;

  vec2 startPt = vec2((0.18 + rx * 0.64) * aspect, 0.66 + ry * 0.26);
  vec2 vel = normalize(vec2(dir * (0.74 + 0.24 * hash21(vec2(cycle, 83.1))), -0.48));
  float travel = 0.28;
  vec2 head = startPt + vel * (p * travel);
  vec2 tail = startPt + vel * (max(0.0, p - 0.30) * travel);

  vec2 cur = vec2(uv.x * aspect, uv.y);
  vec2 seg = head - tail;
  float segLen2 = max(1e-5, dot(seg, seg));
  float proj = clamp(dot(cur - tail, seg) / segLen2, 0.0, 1.0);
  vec2 closest = tail + seg * proj;
  float dist = length(cur - closest);

  float line = smoothstep(0.0024, 0.0, dist);
  float envFade = sin(p * 3.14159265);
  return line * pow(proj, 1.85) * envFade;
}

/** Interactive click-triggered shooting star (naturally occluded behind all 7 cloud layers!). */
vec3 renderClickMeteor(vec2 uv, float aspect, vec4 m) {
  float age = uTime - m.z;
  if (age < 0.0 || age > 1.25) return vec3(0.0);

  float p = age / 1.25;
  float easeP = 1.0 - pow(1.0 - p, 2.2);
  vec2 startPt = vec2(m.x * aspect, m.y);
  vec2 vel = vec2(cos(m.w), sin(m.w));
  float travel = 0.44;
  vec2 head = startPt + vel * (easeP * travel);
  vec2 tail = startPt + vel * (max(0.0, easeP - 0.34) * travel);

  vec2 cur = vec2(uv.x * aspect, uv.y);
  vec2 seg = head - tail;
  float segLen2 = max(1e-5, dot(seg, seg));
  float proj = clamp(dot(cur - tail, seg) / segLen2, 0.0, 1.0);
  vec2 closest = tail + seg * proj;
  float dist = length(cur - closest);

  float core = (1.0 - smoothstep(0.0, 0.0022, dist)) * pow(proj, 1.65);
  float glow = exp(-dist * 190.0) * pow(proj, 2.1) * 0.55;
  float headSpark = exp(-length(cur - head) * 140.0) * 0.95;
  float envFade = sin(p * 3.14159265);

  vec3 tailCol = vec3(0.76, 0.86, 1.00);
  vec3 headCol = vec3(1.00, 0.97, 0.88);
  vec3 col = mix(tailCol, headCol, proj);
  return col * (core + glow + headSpark) * envFade;
}

/**
 * High-altitude 10 km Cirrus uncinus/fibratus ice-crystal wisps:
 * Anisotropic jet-stream combed filaments gently deflected by uGusts[8] wind eddies.
 */
float cirrusField(vec2 uv, float aspect, float t, vec2 camShift, vec2 swirlAmt, float yTop) {
  float band = smoothstep(0.015, 0.13, yTop) * (1.0 - smoothstep(0.32, 0.55, yTop));
  if (band <= 0.005) return 0.0;

  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.72) + camShift * 0.35 + swirlAmt * 0.38;
  // Gentle 13-degree jet-stream shear rotation
  vec2 rot = vec2(p.x * 0.974 + p.y * 0.225, -p.x * 0.225 + p.y * 0.974);
  vec2 q = vec2(rot.x * 1.18 - t * 0.0065, rot.y * 5.2);

  // Domain warp creates organic curved mares'-tail hooks
  float w1 = fbm(q * 0.62 + vec2(3.1, 1.7));
  float w2 = fbm(q * 1.25 + vec2(w1 * 1.45 - t * 0.003, w1 * 0.85));
  float fine = vnoise(vec2(q.x * 3.6 + w2 * 2.1, q.y * 2.8 - w1 * 1.4));

  // Large clear-sky pockets so Cirrus feels editorial & airy, never an opaque sheet
  float pocket = smoothstep(0.36, 0.74, fbm(vec2(rot.x * 0.95 - t * 0.004, rot.y * 2.1 + 6.4)));
  float streaks = smoothstep(0.46, 0.84, w2 * 0.68 + fine * 0.32);

  // Subtle attenuation across top-right intro copy so WCAG AA+ readability never drops
  float uiCalm = 1.0 - 0.32 * smoothstep(0.44, 0.60, uv.x) * (1.0 - smoothstep(0.24, 0.38, yTop));
  return streaks * pocket * band * uiCalm;
}

/**
 * Optical 22-degree hexagonal ice-crystal halo & faint horizontal parhelia (sundogs)
 * around the Sun (Day/Dawn/Dusk) or Moon (Night).
 */
vec3 iceHalo22(vec2 uv, vec2 centerUv, float aspect, float radius, vec3 tint, float warmth) {
  vec2 d = vec2((uv.x - centerUv.x) * aspect, uv.y - centerUv.y);
  float dist = length(d);
  float diff = dist - radius;
  if (abs(diff) > 0.085) return vec3(0.0);

  // Classic 22-degree optical dispersion: faint warm inner rim -> alabaster ring -> soft cool outer tail
  float dIn  = (diff + 0.006) * 110.0;
  float dMid = diff * 78.0;
  float dOut = (diff - 0.011) * 46.0;
  float dSun = diff * 62.0;
  float innerWarm = exp(-(dIn * dIn));
  float mainRing  = exp(-(dMid * dMid));
  float outerCool = exp(-(dOut * dOut)) * smoothstep(-0.004, 0.025, diff);
  // Subtle horizontal parhelia (sundog brightening on left & right flanks of the 22-degree circle)
  float horiz = pow(abs(d.x) / max(0.001, dist), 4.0);
  float sundog = exp(-(dSun * dSun)) * horiz * 0.55;

  vec3 col = tint * (mainRing * 0.72 + sundog)
           + vec3(1.00, 0.74, 0.50) * innerWarm * 0.34 * warmth
           + vec3(0.74, 0.88, 1.00) * outerCool * 0.28;
  return col;
}

/**
 * High-altitude 11 km jet contrail slowly arching across the daytime/twilight zenith
 * and gradually broadening & diffusing into wind-sheared cirrus vapor.
 */
float jetContrail(vec2 uv, float aspect, float time, vec2 swirlAmt, float yTop) {
  if (yTop > 0.44) return 0.0;
  float period = 36.0;
  float cycle = floor(time / period);
  float localT = fract(time / period);
  if (localT > 0.90) return 0.0;

  float headP = localT / 0.82;
  float altOff = (hash21(vec2(cycle, 19.3)) - 0.5) * 0.09;
  vec2 p0 = vec2(-0.08 * aspect, 0.88 + altOff);
  vec2 p1 = vec2(1.12 * aspect, 0.73 + altOff * 0.6);

  vec2 cur = vec2(uv.x * aspect, uv.y) + swirlAmt * 0.032;
  vec2 seg = p1 - p0;
  float segLen2 = max(1e-5, dot(seg, seg));
  float proj = dot(cur - p0, seg) / segLen2;
  if (proj < -0.02 || proj > min(1.04, headP)) return 0.0;

  // Subtle curved arc & wind drift along trail age
  float age = clamp(headP - proj, 0.0, 1.0);
  float curve = sin(proj * 3.14159) * 0.022;
  vec2 onLine = p0 + seg * proj + vec2(0.0, curve);
  float perp = length(cur - onLine);

  // Trail widens smoothly from crisp 1.5px condensation head into ruffled vapor ribbon
  float ruffle = (vnoise(vec2(proj * 26.0 - time * 0.04, cur.y * 42.0)) - 0.5) * 0.0055 * age;
  float halfW = 0.0014 + age * 0.0115;
  float rNorm = max(0.0, perp + ruffle) / halfW;
  float ribbon = exp(-(rNorm * rNorm));
  float ageFade = exp(-age * 2.55) * (1.0 - smoothstep(0.76, 0.90, localT));

  // Tiny sunlit aircraft glint at the leading tip while inside frame
  float glint = headP <= 1.02 ? exp(-length(cur - (p0 + seg * headP + vec2(0.0, sin(headP * 3.14159) * 0.022))) * 240.0) * 1.15 : 0.0;
  return clamp(ribbon * ageFade * 0.42 + glint * 0.55, 0.0, 1.0);
}

/**
 * Natural mountain-sky Milky Way galactic band (22%-32% editorial intensity, zero CGI neon):
 * Diagonal galactic veil with carved Great Rift dark dust lanes & micro star-cloud granulation.
 */
vec3 milkyWayBand(vec2 uv, float aspect, float anim, vec2 camShift, float sEase, float yTop) {
  if (yTop > 0.62) return vec3(0.0);

  float zoom = 1.0 + 0.06 * sEase;
  vec2 p = vec2(((uv.x - 0.5) / zoom) * aspect, (uv.y - 0.72) / zoom + 0.72) + camShift * 0.14;
  // Diagonal band sweeping from upper-left zenith (~x=0.14, yTop=0.04) toward mid-right (~x=0.80, yTop=0.50)
  vec2 centered = p - vec2(0.04 * aspect, 0.74);
  float ca = 0.809; // cos(-36 deg)
  float sa = 0.588; // sin(-36 deg)
  vec2 g = vec2(centered.x * ca - centered.y * sa, centered.x * sa + centered.y * ca);

  float across = exp(-g.y * g.y * 12.5);
  if (across < 0.015) return vec3(0.0);

  // Subtle wavy organic galactic arms + warm core swell toward lower-right southern sky
  float armWarp = fbm(vec2(g.x * 2.1 + 1.4, g.y * 3.8 + 4.2));
  float fineCloud = fbm(vec2(g.x * 5.6 + armWarp * 1.1, g.y * 9.5 - armWarp * 0.9));
  // Carved Great Rift dark dust lane bisecting the bright galactic spine
  float riftCoord = (g.y + (armWarp - 0.5) * 0.085) * 14.0;
  float riftMask = exp(-(riftCoord * riftCoord));
  float riftDust = smoothstep(0.36, 0.72, fbm(vec2(g.x * 4.4 + 7.2, g.y * 12.0 + 2.3)));
  float dustCarve = 1.0 - riftMask * riftDust * 0.68;

  float coreBoost = smoothstep(-0.35, 0.55, g.x) * 0.45 + 0.55;
  float density = across * (0.42 + 0.58 * fineCloud) * dustCarve * coreBoost;

  // Embedded microscopic unresolved star-cloud shimmer strictly inside the bright galactic arms
  float microStars = starField(uv + camShift * 0.02 + vec2(0.17, 0.61), aspect, anim * 0.65, 132.0);

  float horizonFade = 1.0 - smoothstep(0.34, 0.60, yTop);
  vec3 outerVeil = vec3(0.18, 0.27, 0.44);
  vec3 coreGlow  = vec3(0.46, 0.44, 0.52);
  vec3 mwCol = mix(outerVeil, coreGlow, smoothstep(0.28, 0.78, fineCloud * coreBoost));

  return (mwCol * density * 0.40 + vec3(0.84, 0.88, 0.98) * microStars * across * dustCarve * 0.48) * horizonFade;
}

void main() {
  vec2 uv = vUv;
  float aspect = uViewport.x / max(1.0, uViewport.y);
  float yTop = 1.0 - uv.y;
  float anim = 1.0 - uReduced;

  // Gentle 3D aerial idle camera breathing + smooth pointer look
  vec2 idleCam = vec2(
    sin(uTime * 0.17) * 0.020 + sin(uTime * 0.079 + 1.3) * 0.009,
    cos(uTime * 0.13) * 0.011 + sin(uTime * 0.061) * 0.005
  ) * anim;
  vec2 pShift = (uPointer - 0.5) * anim + idleCam;
  vec2 swirl = anim > 0.5 ? gustWarp(uv, aspect) : vec2(0.0);

  // ---------- 1. HERO HYBRID 2.5D ILLUSTRATED CLOUDSCAPE (01 · Sekarang) ----------
  float daylight = smoothstep(-6.0, 14.0, uSunEl);
  float twilight = smoothstep(-9.0, 2.5, uSunEl) * (1.0 - smoothstep(14.0, 44.0, uSunEl));
  float nightAmt = smoothstep(2.0, -10.5, uSunEl);

  // Smooth non-repeating Lissajous idle hover + elastic pointer camera shift
  vec2 cam = clamp((uPointer - 0.5) * 1.75 * anim + idleCam * 8.5, -1.15, 1.15);

  // Rich Rayleigh/Mie atmospheric sky dome behind the 3 alpha-masked cloud layers
  vec3 skyZenith = mix(vec3(0.032, 0.055, 0.125), vec3(0.115, 0.255, 0.465), daylight);
  skyZenith = mix(skyZenith, vec3(0.165, 0.268, 0.398), twilight * 0.90);

  vec3 skyHoriz = mix(vec3(0.105, 0.165, 0.295), vec3(0.525, 0.695, 0.855), daylight);
  skyHoriz = mix(skyHoriz, vec3(0.955, 0.805, 0.615), twilight * 0.94);

  vec3 heroSky = mix(skyZenith, skyHoriz, smoothstep(0.0, 0.64, yTop));
  // Keep deep atmospheric backdrop behind lower cloud gaps if viewport is ultra-tall
  heroSky = mix(heroSky, skyZenith * 0.65, smoothstep(0.76, 1.0, yTop) * 0.45);

  // RESTORED VISIBLE SUN — Crisp glowing solar orb + Mie corona + subtle crepuscular beams
  // Pixel-locked to draggable Solar Dome handle & naturally occluded behind the 2.5D clouds!
  vec2 sunDelta = vec2((uv.x - uSunUv.x) * aspect, uv.y - uSunUv.y);
  float sunDist = length(sunDelta);
  float sunVis = smoothstep(-5.5, 2.0, uSunEl);
  if (sunVis > 0.005 && uHeroMode > 0.01) {
    float core = smoothstep(0.025, 0.012, sunDist) * smoothstep(-3.0, 2.5, uSunEl);
    float innerCorona = exp(-sunDist * 14.5) * 0.46 * sunVis;
    float outerMie = exp(-sunDist * 3.4) * 0.26 * sunVis;
    float rayAngle = atan(uv.y - uSunUv.y, (uv.x - uSunUv.x) * aspect);
    float rays = pow(0.5 + 0.5 * sin(rayAngle * 9.0 + uTime * 0.12 * anim), 2.8)
               * pow(0.5 + 0.5 * cos(rayAngle * 15.0 - uTime * 0.08 * anim), 2.2)
               * exp(-sunDist * 1.9) * smoothstep(0.02, 0.14, sunDist) * 0.14 * sunVis;

    vec3 sunCoreCol = mix(vec3(1.00, 0.90, 0.72), vec3(1.00, 0.98, 0.93), daylight);
    vec3 sunGlowCol = mix(vec3(1.00, 0.70, 0.42), vec3(0.98, 0.95, 0.88), daylight);
    sunGlowCol = mix(sunGlowCol, vec3(1.00, 0.72, 0.44), twilight * 0.90);

    // Warm horizon scatter glow along the sunward side of the sky behind the cloud ridge
    float horizBloom = exp(-abs(yTop - 0.46) * 5.8) * exp(-abs(uv.x - uSunUv.x) * 1.55) * mix(0.16, 0.38, twilight) * sunVis;
    heroSky += sunGlowCol * (outerMie + innerCorona + rays + horizBloom) + sunCoreCol * core * 0.92;
  }

  // Stars, natural mountain-sky Milky Way, sporadic + click-triggered meteors & 3D crescent Moon
  float sunAzSide = uSunUv.x >= 0.48 ? 1.0 : -1.0;
  vec2 moonUv = vec2(sunAzSide > 0.0 ? 0.27 : 0.74, 0.77);
  float moonVis = smoothstep(16.0, -4.0, uSunEl);
  float heroScrollNorm = clamp(uHeroScroll, 0.0, 1.0);
  float heroScrollEase = heroScrollNorm * heroScrollNorm * (3.0 - 2.0 * heroScrollNorm);

  if (uHeroMode > 0.01 && (nightAmt > 0.01 || moonVis > 0.01)) {
    if (nightAmt > 0.01) {
      // Natural diagonal Milky Way galactic ribbon with carved Great Rift dark dust lanes
      vec3 mw = milkyWayBand(uv, aspect, anim, cam * vec2(0.025, 0.014), heroScrollEase, yTop);
      heroSky += mw * nightAmt;

      float s1 = starField(uv + pShift * 0.010 + vec2(0.0, heroScrollEase * 0.03), aspect, anim, 46.0);
      float s2 = starField(uv + vec2(0.37, 0.19) + pShift * 0.018 + vec2(0.0, heroScrollEase * 0.05), aspect, anim, 84.0) * 0.65;
      float starMask = (1.0 - smoothstep(0.45, 0.68, yTop)) * nightAmt;
      heroSky += vec3(0.95, 0.95, 0.92) * (s1 + s2) * starMask * 0.94;

      if (anim > 0.5 && uTier > 0.5) {
        float shoot = sporadicMeteor(uv, aspect, uTime, 7.5);
        heroSky += vec3(0.96, 0.95, 0.90) * shoot * nightAmt * 0.72;
      }
    }

    // Subtle silvery 22-degree lunar ice halo around the crescent Moon at Night
    if (nightAmt > 0.08 && yTop < 0.56) {
      vec3 lunarHalo = iceHalo22(uv, moonUv, aspect, 0.115, vec3(0.68, 0.80, 0.96), 0.18);
      heroSky += lunarHalo * nightAmt * 0.095;
    }

    vec2 mp = vec2((uv.x - moonUv.x) * aspect, uv.y - moonUv.y) / 0.040;
    float md = length(mp);
    float moonHalo = exp(-md * 0.56) * 0.16 * nightAmt;
    heroSky += vec3(0.64, 0.78, 0.95) * moonHalo;
    if (md < 1.0) {
      vec3 N = vec3(mp.x, mp.y, sqrt(max(0.0, 1.0 - md * md)));
      float ph = uMoonPhase * 6.2831853;
      vec3 L = vec3(sin(ph), 0.14, -cos(ph));
      float lit = smoothstep(-0.08, 0.16, dot(N, L));
      float mare = fbm(mp * 3.2 + vec2(4.1, 1.9));
      vec3 moonBright = mix(vec3(0.86, 0.85, 0.80), vec3(0.98, 0.96, 0.91), smoothstep(0.35, 0.7, mare));
      vec3 moonDark = heroSky * 0.92 + vec3(0.02, 0.03, 0.06) * nightAmt;
      float edge = 1.0 - smoothstep(0.90, 1.0, md);
      heroSky = mix(heroSky, mix(moonDark, moonBright, lit), edge * mix(0.42, 0.96, nightAmt) * moonVis);
    }
  }

  // Click-triggered shooting star (twilight & night, naturally occluded behind all 7 cloud layers!)
  if (uHeroMode > 0.01 && anim > 0.5 && uSunEl < 6.0) {
    float meteorVis = 1.0 - smoothstep(-2.0, 6.0, uSunEl);
    heroSky += renderClickMeteor(uv, aspect, uClickMeteor) * meteorVis;
  }

  // --- UPPER ATMOSPHERIC CANOPY (10 km Cirrus wisps, 22-deg Solar Ice Halo & 11 km Jet Contrail) ---
  // Rendered strictly BEFORE the 7-layer cumulus cloudscape so drifting clouds naturally occlude them!
  if (uHeroMode > 0.01 && yTop < 0.56) {
    vec2 upperZoomUv = (uv - vec2(0.5, 0.65)) / (1.0 + 0.06 * heroScrollEase) + vec2(0.5, 0.65)
                     + vec2(0.0, -0.04 * heroScrollEase);
    float cirrus = cirrusField(upperZoomUv, aspect, uTime * anim, cam * vec2(0.032, 0.018), swirl, yTop);

    // Cirrus color adapts honestly: crisp ice white at Noon, rose-copper-gold at Dawn/Dusk, moonlit silver at Night
    vec3 cirDay   = vec3(0.94, 0.96, 1.00);
    vec3 cirDusk  = vec3(1.00, 0.77, 0.59);
    vec3 cirNight = vec3(0.38, 0.50, 0.72);
    vec3 cirCol = mix(cirNight, cirDay, daylight);
    cirCol = mix(cirCol, cirDusk, twilight * 0.92);

    // Subtle forward-scatter brightening where 10 km ice crystals pass near the Sun / Moon
    vec2 activeUpperLight = mix(uSunUv, moonUv, nightAmt);
    float upperLightProx = exp(-length(vec2((uv.x - activeUpperLight.x) * aspect, uv.y - activeUpperLight.y)) * 2.4);
    cirCol += mix(vec3(0.22, 0.28, 0.42), vec3(0.32, 0.24, 0.14), daylight + twilight) * upperLightProx * 0.42;

    float cirOpacity = mix(0.14, 0.30, daylight) + twilight * 0.08;
    heroSky = mix(heroSky, clamp(cirCol, 0.0, 1.0), clamp(cirrus * cirOpacity, 0.0, 0.38));

    // Optical 22-degree Solar Ice Halo (modulated subtly by Cirrus crystals, visible Noon/Dawn/Dusk)
    if (sunVis > 0.02) {
      vec3 haloTint = mix(vec3(1.00, 0.84, 0.66), vec3(0.96, 0.98, 1.00), daylight);
      vec3 solarHalo = iceHalo22(uv, uSunUv, aspect, 0.155, haloTint, 0.55 + twilight * 0.45);
      heroSky += solarHalo * sunVis * (0.095 + cirrus * 0.12);
    }

    // High-altitude 11 km jet contrail slowly arcing & diffusing in the upper wind (Day / Dawn / Dusk)
    float dayOrTwil = clamp(daylight + twilight * 0.85, 0.0, 1.0);
    if (dayOrTwil > 0.05 && yTop < 0.44) {
      float contrail = jetContrail(upperZoomUv, aspect, uTime * anim + 9.0, swirl, yTop);
      if (contrail > 0.002) {
        vec3 ctCol = mix(vec3(1.00, 0.82, 0.66), vec3(0.97, 0.98, 1.00), daylight);
        heroSky = mix(heroSky, ctCol, clamp(contrail * dayOrTwil * 0.72, 0.0, 0.65));
      }
    }
  }

  // Composite 7 Interleaved 2.5D Illustrated Cloud Layers + 5 Independent Drifting Clouds + Cloud-Parting Scroll Dive
  if (uHeroMode > 0.01 && uTexReady > 0.005) {
    float sNorm = clamp(uHeroScroll, 0.0, 1.0);
    float sEase = sNorm * sNorm * (3.0 - 2.0 * sNorm);

    vec2 activeLightUv = mix(uSunUv, moonUv, nightAmt);
    float lightProx = exp(-length(vec2((uv.x - activeLightUv.x) * aspect, uv.y - activeLightUv.y)) * 2.0);
    float sideBias = clamp((uv.x - 0.5) * (activeLightUv.x - 0.5) * 2.4, -0.5, 0.5);

    vec3 rimTint = mix(vec3(0.66, 0.80, 0.98), vec3(0.98, 0.96, 0.90), daylight);
    rimTint = mix(rimTint, vec3(1.00, 0.74, 0.45), twilight * 0.94);

    // --- DRIFTER A (DEEP BACK — 1 layer BEHIND Far Horizon Ridge!) ---
    vec4 drA = sampleDrifterSlot(
      uTexUpper, uv, aspect,
      2.0, 0.74, 0.57, 0.17, 0.0036,
      cam * vec2(0.009, 0.005), 0.7, anim,
      sEase, 0.04, 0.02, 0.03, 0.0, swirl * 0.008
    );
    if (drA.a > 0.005) {
      vec3 litA = relightCloudLayer(drA, 0.12, daylight, twilight, nightAmt, lightProx, sideBias, skyHoriz, rimTint, 0.44);
      heroSky = mix(heroSky, litA, drA.a * 0.86 * uTexReady);
    }

    // --- LAYER 2: DISTANT HORIZON CUMULUS RANGE (Deep Aerial Perspective) ---
    vec4 farTex = sampleBottomCloudLayer(
      uTexFar, uv, aspect, 1600.0 / 560.0,
      0.56, 0.14, 1.10,
      cam * vec2(0.015, 0.008),
      vec2(sin(uTime * 0.21) * 0.0014, cos(uTime * 0.17) * 0.0010) * anim,
      swirl * 0.010,
      sEase, 0.05, 0.03, 0.0
    );
    if (farTex.a > 0.005) {
      vec3 farLit = relightCloudLayer(farTex, 0.20, daylight, twilight, nightAmt, lightProx, sideBias, skyHoriz, rimTint, 0.40);
      heroSky = mix(heroSky, farLit, farTex.a * uTexReady);
    }

    // --- DRIFTER C (BACK-MID RIGHT — 1 layer FORWARD of Far Ridge, flipped silhouette) ---
    vec4 drC = sampleDrifterSlot(
      uTexUpper, uv, aspect,
      2.0, 0.86, 0.79, 0.19, 0.0054,
      cam * vec2(0.017, 0.010), 2.9, anim,
      sEase, 0.09, 0.05, 0.06, 1.0, swirl * 0.014
    );
    if (drC.a > 0.005) {
      vec3 litC = relightCloudLayer(drC, 0.30, daylight, twilight, nightAmt, lightProx, sideBias, skyHoriz, rimTint, 0.26);
      heroSky = mix(heroSky, litC, drC.a * uTexReady);
    }

    // --- DRIFTER B (BACK-MID LEFT — Between Far Ridge & Main Mid Cloudscape, glides past Sun/Moon!) ---
    vec4 drB = sampleDrifterSlot(
      uTexUpper, uv, aspect,
      0.0, 0.24, 0.74, 0.23, 0.0072,
      cam * vec2(0.022, 0.013), 1.4, anim,
      sEase, 0.11, 0.07, 0.08, 0.0, swirl * 0.017
    );
    if (drB.a > 0.005) {
      vec3 litB = relightCloudLayer(drB, 0.36, daylight, twilight, nightAmt, lightProx, sideBias, skyHoriz, rimTint, 0.20);
      heroSky = mix(heroSky, litB, drB.a * uTexReady);
    }

    // --- LAYER 4: MONUMENTAL MID CLOUDSCAPE + 2-TAP 2.5D DEPTH-MAP DISPLACEMENT ---
    float midZoom = 1.12 + 0.11 * sEase;
    vec2 midBase = coverUv(uv, aspect, 16.0 / 9.0, midZoom) + vec2(0.0, 0.026);
    float d0 = texture2D(uTexDepth, clamp(midBase, 0.002, 0.998)).r;
    vec2 depthShift = cam * vec2(0.036, 0.021) + vec2(0.0, 0.052 * sEase);
    vec2 midProbe = clamp(midBase + depthShift * (d0 - 0.26), 0.002, 0.998);
    float d1 = texture2D(uTexDepth, midProbe).r;
    float dMid = mix(d0, d1, 0.52);

    vec2 breatheUv = vec2(
      sin(midBase.y * 11.0 + uTime * 0.40) * 0.0018,
      cos(midBase.x * 8.5 - uTime * 0.32) * 0.0013
    ) * (0.25 + dMid * 0.75) * anim;

    vec2 uvMid = clamp(midBase + depthShift * (dMid - 0.26) + breatheUv + swirl * 0.020 * (0.35 + dMid), 0.002, 0.998);
    vec4 midTex = texture2D(uTexMid, uvMid);
    if (midTex.a > 0.005) {
      vec3 midLit = relightCloudLayer(midTex, dMid, daylight, twilight, nightAmt, lightProx, sideBias, skyHoriz, rimTint, 0.22);
      heroSky = mix(heroSky, midLit, midTex.a * uTexReady);
    }

    // --- DRIFTER D (MID-FRONT — 1 LAYER IN FRONT OF Main Mid Towers, BEHIND Layer 5 Swells!) ---
    vec4 drD = sampleDrifterSlot(
      uTexUpper, uv, aspect,
      1.0, 0.56, 0.62, 0.23, 0.0112,
      cam * vec2(0.039, 0.022), 4.2, anim,
      sEase, 0.14, 0.12, 0.14, 0.0, swirl * 0.023
    );
    if (drD.a > 0.005) {
      vec3 litD = relightCloudLayer(drD, 0.68, daylight, twilight, nightAmt, lightProx, sideBias, skyHoriz, rimTint, 0.10);
      heroSky = mix(heroSky, litD, drD.a * uTexReady);
    }

    // --- LAYER 5: MID-FRONT ROLLING CUMULUS SWELLS (Gentle 3D Parting + Dolly Zoom) ---
    vec4 midFrontTex = sampleBottomCloudLayer(
      uTexMidFront, uv, aspect, 1600.0 / 600.0,
      0.49, 0.14, 1.15,
      cam * vec2(0.044, 0.025),
      vec2(sin(uTime * 0.29 + 1.2) * 0.0020, cos(uTime * 0.24) * 0.0015) * anim,
      swirl * 0.024,
      sEase, 0.14, 0.06, 0.08
    );
    if (midFrontTex.a > 0.005) {
      vec3 midFrontLit = relightCloudLayer(midFrontTex, 0.78, daylight, twilight, nightAmt, lightProx * 0.88, sideBias, skyHoriz, rimTint, 0.10);
      heroSky = mix(heroSky, midFrontLit, midFrontTex.a * uTexReady);
    }

    // --- DRIFTER E (NEAR-MID — 1 LAYER IN FRONT OF Layer 5 Swells, BEHIND Layer 6 Corner Pillows!) ---
    vec4 drE = sampleDrifterSlot(
      uTexUpper, uv, aspect,
      0.0, 0.08, 0.44, 0.21, 0.0148,
      cam * vec2(0.052, 0.028), 5.6, anim,
      sEase, 0.16, 0.18, 0.20, 1.0, swirl * 0.028
    );
    if (drE.a > 0.005) {
      float drEFade = 1.0 - smoothstep(0.55, 0.96, sEase);
      vec3 litE = relightCloudLayer(drE, 0.86, daylight, twilight, nightAmt, lightProx * 0.80, sideBias, skyHoriz, rimTint, 0.05);
      heroSky = mix(heroSky, litE, drE.a * 0.92 * drEFade * uTexReady);
    }

    // --- LAYER 6: CLOSE FOREGROUND CORNER PILLOWS (+16% Bottom Bleed + Hero Cloud-Parting Curtain!) ---
    vec4 nearTex = sampleBottomCloudLayer(
      uTexNear, uv, aspect, 1600.0 / 520.0,
      0.43, 0.16, 1.19,
      cam * vec2(0.058, 0.032),
      vec2(sin(uTime * 0.34) * 0.0024, cos(uTime * 0.27) * 0.0018) * anim,
      swirl * 0.028,
      sEase, 0.19, 0.09, 0.19
    );
    if (nearTex.a > 0.005) {
      float nearFade = 1.0 - smoothstep(0.58, 0.98, sEase);
      vec3 nearLit = relightCloudLayer(nearTex, 0.93, daylight, twilight, nightAmt, lightProx * 0.72, sideBias, skyHoriz, rimTint, 0.03);
      heroSky = mix(heroSky, nearLit, nearTex.a * nearFade * uTexReady);
    }

    // --- LAYER 7: EXTREME-NEAR SOFT-DOF OUTER CORNERS (Deepest Cinema Parallax + Dramatic Parting!) ---
    vec4 extremeTex = sampleBottomCloudLayer(
      uTexExtremeNear, uv, aspect, 1600.0 / 500.0,
      0.39, 0.16, 1.23,
      cam * vec2(0.072, 0.038),
      vec2(sin(uTime * 0.38 + 2.1) * 0.0028, cos(uTime * 0.31 + 0.8) * 0.0021) * anim,
      swirl * 0.034,
      sEase, 0.26, 0.12, 0.31
    );
    if (extremeTex.a > 0.005) {
      float extFade = 1.0 - smoothstep(0.38, 0.88, sEase);
      vec3 extLit = relightCloudLayer(extremeTex, 0.99, daylight, twilight, nightAmt, lightProx * 0.56, sideBias, skyHoriz, rimTint, 0.0);
      // Slight cinema foreground silhouette depth contrast so extreme corners frame Langit luxuriously
      extLit *= mix(0.84, 0.90, daylight);
      heroSky = mix(heroSky, extLit, extremeTex.a * extFade * uTexReady);
    }

    // Subtle lower atmospheric depth tint behind bottom telemetry (fades away as scroll parts into cotton rag!)
    float botLegibility = smoothstep(0.84, 1.0, yTop) * (1.0 - smoothstep(0.25, 0.72, sEase));
    vec3 botTint = mix(vec3(0.07, 0.11, 0.21), vec3(0.03, 0.05, 0.12), nightAmt);
    heroSky = mix(heroSky, botTint, botLegibility * 0.44);

    // Seamless reversible cotton-rag mist bloom (#F2EFE9) melting the parted 7-layer cloud corridor into 02 · Cahaya!
    float ragScroll = smoothstep(0.36, 0.98, sEase);
    float ragGrad = smoothstep(0.15, 0.98, yTop + ragScroll * 0.42);
    heroSky = mix(heroSky, vec3(0.949, 0.937, 0.914), ragScroll * ragGrad * 0.94);
  }

  // ---------- 2. CONTINUOUS VERTICAL ASCENT SKY (04 · Lepas -> 08 · Termosfer, 0..100 km) ----------
  vec3 cRelease  = vec3(0.285, 0.478, 0.686);
  vec3 cTropoTop = vec3(0.118, 0.252, 0.422);
  vec3 cTropoLow = vec3(0.155, 0.312, 0.492);
  vec3 cStratos  = vec3(0.088, 0.155, 0.275);
  vec3 cMeso     = vec3(0.052, 0.086, 0.162);
  vec3 cVacuum   = vec3(0.028, 0.043, 0.078);
  vec3 cOzone    = vec3(0.510, 0.545, 0.720);

  float tRelease = smoothstep(0.0, 2400.0, uAltitude);
  float tStrato  = smoothstep(9000.0, 26000.0, uAltitude);
  float tMeso    = smoothstep(42000.0, 68000.0, uAltitude);
  float tVacuum  = smoothstep(76000.0, 96000.0, uAltitude);

  vec3 topCol = mix(cRelease, cTropoTop, tRelease);
  topCol = mix(topCol, cStratos, tStrato);
  topCol = mix(topCol, cMeso, tMeso);
  topCol = mix(topCol, cVacuum, tVacuum);

  vec3 botCol = mix(mix(vec3(0.84, 0.87, 0.90), cTropoLow, clamp(uRelease * 1.15, 0.0, 1.0)), cTropoLow, tRelease);
  botCol = mix(botCol, cStratos, smoothstep(11000.0, 34000.0, uAltitude));
  botCol = mix(botCol, cMeso, smoothstep(48000.0, 78000.0, uAltitude));
  botCol = mix(botCol, cVacuum, smoothstep(86000.0, 100000.0, uAltitude));

  vec3 ascentSky = mix(topCol, botCol, smoothstep(0.0, 1.0, yTop));

  // True 3D multi-plane volumetric clouds flying past in 04 · Lepas & 05 · Troposfer (zero flat ovals!)
  float tropoPresence = 1.0 - smoothstep(10500.0, 16000.0, uAltitude);
  if (tropoPresence > 0.01 && uHeroMode < 0.99) {
    float climbScroll = uScrollY * 0.00078 + uRelease * 2.2;
    // Perspective zoom during 04 · Lepas makes volumetric clouds rush outward/downward past camera!
    float zoom = 1.0 + sin(clamp(uRelease, 0.0, 1.0) * 3.14159) * 0.32;
    vec2 centered = (uv - 0.5) * vec2(aspect, 1.0);

    vec2 cFarP = centered * 1.35 * zoom + vec2(uTime * 0.014 * anim, climbScroll * 0.58) + pShift * 0.08 + swirl * 0.7;
    float hFar = cloudHeight(cFarP, uTime * anim);
    float dFar = smoothstep(0.45, 0.82, hFar);

    vec2 cNearP = centered * 2.15 * zoom + vec2(-uTime * 0.022 * anim, climbScroll * 1.32) + pShift * 0.16 + swirl * 1.4;
    float hNear = cloudHeight(cNearP, uTime * anim);
    float hNearL = cloudHeight(cNearP + vec2(-0.14, 0.14), uTime * anim);
    float dNear = smoothstep(0.48, 0.82, hNear);
    float litNear = clamp(0.62 - (hNearL - hNear) * 2.8, 0.0, 1.0);

    vec3 nearCol = mix(vec3(0.42, 0.54, 0.68), vec3(0.95, 0.96, 0.97), litNear);
    ascentSky = mix(ascentSky, vec3(0.76, 0.84, 0.92), dFar * 0.24 * tropoPresence);
    ascentSky = mix(ascentSky, nearCol, dNear * 0.34 * tropoPresence);

    if (uTier > 0.5) {
      float shaft = pow(0.5 + 0.5 * sin((uv.x * aspect + yTop * 0.55) * 7.5 + uTime * 0.12 * anim), 3.0);
      ascentSky += vec3(0.80, 0.88, 0.96) * shaft * (1.0 - yTop) * 0.08 * tropoPresence;
    }
  }

  // Translucent shimmering stratospheric ozone UV-absorption veil (18 -> 40 km)
  float ozoneBand = smoothstep(15000.0, 24000.0, uAltitude) * (1.0 - smoothstep(34000.0, 45000.0, uAltitude));
  if (ozoneBand > 0.01 && uHeroMode < 0.99) {
    float wave = sin(uv.x * 5.0 + uTime * 0.25 * anim) * 0.035;
    float ozoneRibbon = exp(-pow((yTop + wave - 0.48) * 3.4, 2.0));
    float shimmer = 0.72 + 0.28 * fbm(vec2(uv.x * aspect * 3.0 + uTime * 0.04 * anim, yTop * 4.0));
    ascentSky += cOzone * ozoneBand * ozoneRibbon * shimmer * 0.16;
  }

  // Luminous silver-blue noctilucent polar ice waves near 82 km mesopause
  float noctPresence = smoothstep(68000.0, 80000.0, uAltitude) * (1.0 - smoothstep(84500.0, 92000.0, uAltitude));
  if (noctPresence > 0.01 && uHeroMode < 0.99) {
    vec2 nUv = vec2(uv.x * aspect * 2.8 + uTime * 0.016 * anim, uv.y * 8.5 + sin(uv.x * 6.0) * 0.3);
    float noct = smoothstep(0.50, 0.86, fbm(nUv)) * exp(-pow((yTop - 0.62) * 4.8, 2.0));
    ascentSky += vec3(0.74, 0.83, 0.94) * noct * noctPresence * 0.20;
  }

  // Sporadic silent micro-meteor streaking across mesosphere (52..86 km)
  float mesoWindow = smoothstep(50000.0, 58000.0, uAltitude) * (1.0 - smoothstep(82000.0, 90000.0, uAltitude));
  if (mesoWindow > 0.01 && uHeroMode < 0.99 && uTier > 0.5 && anim > 0.5) {
    float meteor = sporadicMeteor(uv, aspect, uTime, 8.2);
    ascentSky += vec3(0.96, 0.89, 0.72) * meteor * mesoWindow * 0.62;
  }

  // High-altitude stars that STOP twinkling above 84 km (zero atmospheric scintillation)
  float starPresence = smoothstep(24000.0, 60000.0, uAltitude);
  if (starPresence > 0.01 && uHeroMode < 0.99) {
    float twinkle = (1.0 - smoothstep(32000.0, 84000.0, uAltitude)) * anim;
    float sA = starField(uv + vec2(0.0, uScrollY * 0.000020) + pShift * 0.008, aspect, twinkle, 46.0);
    float sB = starField(uv + vec2(0.41, 0.23 + uScrollY * 0.000012) + pShift * 0.014, aspect, twinkle, 84.0) * 0.58;
    float limbClear = 1.0 - smoothstep(0.72, 0.98, yTop) * smoothstep(58000.0, 96000.0, uAltitude) * (1.0 - uReturnBlend);
    ascentSky += vec3(0.96, 0.95, 0.92) * (sA + sB) * starPresence * limbClear * 0.90;
  }

  // Curved Earth atmospheric limb + detached 90 km 557.7 nm airglow arc
  // Gently lowers & dissolves with uReturnBlend so 08 -> 09 has ZERO horizontal hard seam!
  float limbPresence = smoothstep(54000.0, 96000.0, uAltitude) * (1.0 - smoothstep(0.0, 0.78, uReturnBlend));
  if (limbPresence > 0.01 && uHeroMode < 0.99) {
    float dx = (uv.x - 0.5) * 2.0;
    float curveY = 0.975 + uReturnBlend * 0.14 - 0.092 * limbPresence * (1.0 - dx * dx);
    float distFromLimb = yTop - curveY;

    float rayleighEdge = exp(-abs(distFromLimb) * 32.0) * 0.30 * limbPresence;
    float outerRayleigh = exp(-max(0.0, -distFromLimb) * 13.0) * 0.16 * limbPresence;
    ascentSky += vec3(0.32, 0.54, 0.76) * (rayleighEdge + outerRayleigh);

    float airglowPresence = smoothstep(68000.0, 92000.0, uAltitude) * (1.0 - smoothstep(0.0, 0.65, uReturnBlend));
    float airglowDist = distFromLimb + 0.044;
    float airglowLine = exp(-pow(airglowDist * 90.0, 2.0)) * 0.18 * airglowPresence;
    float airglowSoft = exp(-abs(airglowDist) * 32.0) * 0.06 * airglowPresence;
    ascentSky += vec3(0.56, 0.78, 0.56) * (airglowLine + airglowSoft);

    float earthMask = smoothstep(0.004, 0.025, distFromLimb);
    ascentSky = mix(ascentSky, vec3(0.028, 0.043, 0.078), earthMask * 0.88 * limbPresence);
  }

  // Cursor-deflected live WebGL auroral curtains across 08 · Termosfer (74 -> 100 km)
  float auroraPresence = smoothstep(74000.0, 88000.0, uAltitude) * (1.0 - smoothstep(0.15, 0.92, uReturnBlend));
  if (auroraPresence > 0.01 && uHeroMode < 0.99) {
    float kpNorm = clamp((uKp - 1.0) / 8.0, 0.0, 1.0);
    float ptrDist = abs(uv.x - uPointer.x);
    float magBend = exp(-ptrDist * 5.2) * (uPointer.y - 0.5) * 0.16 * anim;

    float sway = sin(uv.x * 4.4 + uTime * 0.22 * anim) * 0.052
               + sin(uv.x * 9.8 - uTime * 0.14 * anim) * 0.022
               + magBend;
    float fold = fbm(vec2(uv.x * aspect * 2.0 + uTime * 0.032 * anim + swirl.x * 0.8, (yTop + sway) * 1.45));
    float rays = smoothstep(0.38, 0.85, fbm(vec2(uv.x * aspect * 7.2 - uTime * 0.055 * anim + magBend * 1.5, yTop * 0.55)));
    float curtain = smoothstep(0.34, 0.82, fold) * (0.45 + 0.55 * rays);

    float bandRed    = exp(-pow((yTop + sway - 0.16) * 4.2, 2.0)) * smoothstep(0.14, 0.88, kpNorm);
    float bandGreen  = exp(-pow((yTop + sway - 0.36) * 3.8, 2.0));
    float bandViolet = exp(-pow((yTop + sway - 0.56) * 6.5, 2.0)) * smoothstep(0.38, 0.92, kpNorm);

    vec3 cAuroraG = vec3(0.494, 0.784, 0.627);
    vec3 cAuroraR = vec3(0.741, 0.388, 0.388);
    vec3 cAuroraV = vec3(0.514, 0.569, 0.847);

    vec3 auroraCol = cAuroraG * bandGreen * 0.92 + cAuroraR * bandRed * 0.72 + cAuroraV * bandViolet * 0.78;
    float strength = mix(0.14, 0.42, kpNorm) * auroraPresence;
    ascentSky += auroraCol * curtain * strength;
  }

  // Soft warm dusk atmospheric wash rising from bottom edge as 09 · Kembali approaches (0 hard seam!)
  if (uReturnBlend > 0.01 && uHeroMode < 0.99) {
    float duskGrad = smoothstep(0.25, 1.0, yTop) * uReturnBlend;
    ascentSky = mix(ascentSky, vec3(0.14, 0.14, 0.21), duskGrad * 0.55);
  }

  vec3 col = mix(ascentSky, heroSky, uHeroMode);
  float dither = (hash21(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
}
`;
