"use client"

import * as React from "react"

/**
 * Halftone Nebula. The ink density is sampled once per printed cell, then
 * the dots, parallax stars and fine spikes are drawn at display resolution.
 * All positions use CSS pixels, with the origin at the bottom left.
 */
export type NebulaParams = {
  pixel: number
  dotMin: number
  dotMax: number
  levels: number
  scale: number
  warp: number
  drift: number
  density: number
  threshold: number
  softness: number
  band: number
  bandAngle: number
  bandOffset: number
  bandWidth: number
  haze: number
  stars: number
  twinkle: number
  starDrift: number
  sparkles: number
  seed: number
  spikeWidth: number
  planet: boolean
  planetX: number
  planetY: number
  planetRadius: number
  parallax: number
  lens: number
  lensRadius: number
  lensPush: number
  rippleSpeed: number
  speed: number
  vignette: number
  grain: number
  voidColor: string
  hazeColor: string
  duskColor: string
  wineColor: string
  crimsonColor: string
  hotColor: string
  starColor: string
}

export const NEBULA_DEFAULTS: NebulaParams = {
  pixel: 6, dotMin: 0.12, dotMax: 0.56, levels: 7,
  scale: 1.7, warp: 1.5, drift: 0.035, density: 0.5, threshold: 0.54, softness: 0.5,
  band: 0.5, bandAngle: 1.05, bandOffset: 0.42, bandWidth: 0.34, haze: 0.8,
  stars: 1, twinkle: 1.4, starDrift: 1.2, sparkles: 9, seed: 11, spikeWidth: 1,
  planet: true, planetX: 0.26, planetY: 0.36, planetRadius: 0.075,
  parallax: 1, lens: 0.55, lensRadius: 170, lensPush: 0.3, rippleSpeed: 420,
  speed: 1, vignette: 0.5, grain: 0.035,
  voidColor: "#050309", hazeColor: "#161a38", duskColor: "#3b1646", wineColor: "#5c0d31",
  crimsonColor: "#c01245", hotColor: "#ff1f5a", starColor: "#f6e2e8",
}

export const NEBULA_PRESETS = {
  crimson: {},
  ultraviolet: {
    hazeColor: "#10183f", duskColor: "#2a1a5e", wineColor: "#3d1478",
    crimsonColor: "#7b2cf0", hotColor: "#c77dff", starColor: "#eef0ff",
    bandAngle: 2.2, bandOffset: 0.3, planetX: 0.74, planetY: 0.3, seed: 4,
  },
  abyssal: {
    voidColor: "#02060a", hazeColor: "#0a1f2e", duskColor: "#0d2f3f", wineColor: "#0a4453",
    crimsonColor: "#0f8f9f", hotColor: "#3ff2e0", starColor: "#e4fffb",
    band: 0.5, bandAngle: -0.4, bandOffset: -0.2, planetX: 0.7, planetY: 0.66, seed: 23,
  },
  solar: {
    voidColor: "#070403", hazeColor: "#231208", duskColor: "#3d1a07", wineColor: "#6e2406",
    crimsonColor: "#d8520c", hotColor: "#ffb020", starColor: "#fff3d6",
    warp: 1.9, band: 0.72, bandAngle: 0.4, planetRadius: 0.1, seed: 5,
  },
  phosphor: {
    voidColor: "#020502", hazeColor: "#08170c", duskColor: "#0c2412", wineColor: "#0e3d18",
    crimsonColor: "#1f9d3a", hotColor: "#6dff7a", starColor: "#e6ffe8",
    pixel: 5, levels: 5, planet: false, sparkles: 6, seed: 31,
  },
  aegean: {
    voidColor: "#050f23", hazeColor: "#112956", duskColor: "#2b2758", wineColor: "#28468f",
    crimsonColor: "#4c84c9", hotColor: "#a5daff", starColor: "#ffe1a6",
    pixel: 4, dotMin: 0.06, dotMax: 0.42, levels: 14, planet: false,
    stars: 1.12, twinkle: 0.82, starDrift: 0.55, sparkles: 9, seed: 44, spikeWidth: 1.25,
    drift: 0.017, warp: 1.7, bandAngle: 0.38, bandOffset: -0.36, bandWidth: 0.245,
    band: 0.68, threshold: 0.56, softness: 0.67, haze: 0.74, vignette: 0.12,
    lensRadius: 165, lensPush: 0.24, lens: 0.65, parallax: 0.24, grain: 0.015,
  },
} satisfies Record<string, Partial<NebulaParams>>

const MAX_SPARKS = 16
const MAX_RIPPLES = 4

type Slot = [keyof NebulaParams, "f" | "c"]
const UNIFORMS: Slot[] = [
  ["pixel", "f"], ["dotMin", "f"], ["dotMax", "f"], ["levels", "f"],
  ["scale", "f"], ["warp", "f"], ["drift", "f"], ["density", "f"],
  ["threshold", "f"], ["softness", "f"],
  ["band", "f"], ["bandAngle", "f"], ["bandOffset", "f"], ["bandWidth", "f"], ["haze", "f"],
  ["stars", "f"], ["twinkle", "f"], ["starDrift", "f"], ["spikeWidth", "f"],
  ["parallax", "f"], ["lens", "f"], ["lensRadius", "f"], ["lensPush", "f"], ["rippleSpeed", "f"],
  ["vignette", "f"], ["grain", "f"],
  ["voidColor", "c"], ["hazeColor", "c"], ["duskColor", "c"], ["wineColor", "c"],
  ["crimsonColor", "c"], ["hotColor", "c"], ["starColor", "c"],
]

const uName = (k: string) => "u" + k[0].toUpperCase() + k.slice(1)
const declare = (slots: Slot[]) => slots.map(([k, kind]) =>
  `uniform ${kind === "c" ? "vec3" : "float"} ${uName(k)};`).join("\n")

const VERT = `#version 300 es
layout(location = 0) in vec2 position;
void main(){
  gl_Position = vec4(position, 0.0, 1.0);
}`

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uDpr;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerOn;
uniform vec2 uLook;
uniform int uSparkCount;
uniform vec4 uSpark[${MAX_SPARKS}];
uniform vec4 uSparkB[${MAX_SPARKS}];
uniform vec4 uRipple[${MAX_RIPPLES}];
uniform vec4 uPlanet;
${declare(UNIFORMS)}
out vec4 frag;

float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i), b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0)), d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = r * p * 2.03 + 17.1; a *= 0.5; }
  return s / 0.96875;
}
vec2 shift(float depth){
  return uLook * uParallax * depth * 28.0;
}
float influence(vec2 delta){
  return exp(-dot(delta, delta) / (uLensRadius * uLensRadius)) * uPointerOn;
}
`

const FIELD = COMMON + `
void main(){
  vec2 pos = gl_FragCoord.xy * max(uPixel, 1.0);
  vec2 resCss = uRes / uDpr;
  float minSide = min(resCss.x, resCss.y);
  vec2 uv = (pos - 0.5 * resCss) / minSide;
  vec2 p = uv * uScale + uLook * uParallax * 0.05;

  vec2 toP = pos - uPointer;
  float lamp = influence(toP);
  // Sample closer to the pointer so the visible ink moves outwards.
  p -= toP / minSide * lamp * uLensPush * uScale;

  float ring = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRipple[i];
    float age = uTime - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 2.4) continue;
    vec2 dv = pos - r.xy;
    float dist = length(dv);
    float delta = (dist - age * uRippleSpeed) / (14.0 + age * 26.0);
    float k = exp(-delta * delta) * (1.0 - age / 2.4) * r.w;
    ring += k;
    p += dv / max(dist, 1.0) * k * 0.12;
  }

  float t = uTime * uDrift;
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.7)), fbm(p + vec2(5.2, 1.3) - t * 0.5));
  float n = fbm(p + uWarp * q + vec2(t * 0.4, -t * 0.25));
  vec2 dir = vec2(cos(uBandAngle), sin(uBandAngle));
  float along = dot(uv, dir);
  float across = dot(uv, vec2(-dir.y, dir.x)) - uBandOffset - 0.22 * sin(along * 2.3 + t * 3.0) - (q.x - 0.5) * 0.35;
  float river = exp(-across * across / (uBandWidth * uBandWidth));

  float raw = n + river * uBand * 0.5 + (uDensity - 0.5) * 0.5;
  float d = smoothstep(uThreshold, uThreshold + uSoftness, raw);
  float rim = dot(toP, toP) / (uLensRadius * uLensRadius);
  d = clamp(d + lamp * uLens * (rim * 0.7 - 0.1) + ring * 0.55, 0.0, 1.0);

  for (int i = 0; i < ${MAX_SPARKS}; i++) {
    if (i >= uSparkCount) break;
    vec4 s = uSpark[i], b = uSparkB[i];
    float grow = smoothstep(0.0, 0.6, uTime - s.w);
    float dist = length(pos - s.xy - shift(1.2));
    d += exp(-dist / max(b.w * 2.2 * (1.0 + b.z * 0.6), 1.0)) * 0.55 * grow;
  }

  float hz = smoothstep(0.25, 0.75, n + river * 0.25) * uHaze;
  float tone = fbm(p * 0.45 + vec2(11.0, -3.0) + t * 0.2);
  frag = vec4(d, hz, tone, 1.0);
}`

const FRAG = COMMON + `
uniform highp sampler2D uField;
float bayer4(vec2 c){
  vec2 m = mod(c, 4.0);
  int i = int(m.x) + int(m.y) * 4;
  int b[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(b[i]) + 0.5) / 16.0;
}
vec3 ramp(float d, vec3 haze){
  vec3 c = mix(uVoidColor, haze, smoothstep(0.0, 0.22, d));
  c = mix(c, uWineColor, smoothstep(0.18, 0.44, d));
  c = mix(c, uCrimsonColor, smoothstep(0.42, 0.72, d));
  return mix(c, uHotColor, smoothstep(0.7, 0.96, d));
}
void main(){
  vec2 css = gl_FragCoord.xy / uDpr;
  float px = max(uPixel, 1.0);
  vec2 cell = floor(css / px);
  vec2 cellC = (cell + 0.5) * px;
  vec2 f = fract(css / px) - 0.5;
  float L = max(uLevels, 2.0);
  float dith = bayer4(cell);
  float aa = 0.55 / uDpr;

  // Print a halftone disc over the darker ink in each cell.
  vec3 g = texelFetch(uField, ivec2(cell), 0).rgb;
  vec3 hazeCol = mix(uHazeColor, uDuskColor, smoothstep(0.38, 0.62, g.z));
  float dq = clamp(floor(g.x * L + dith) / L, 0.0, 1.0);
  float hq = floor(g.y * 3.0 + dith) / 3.0;
  vec3 bg = mix(uVoidColor, hazeCol, hq * 0.7);
  bg = mix(bg, ramp(g.x * 0.8, hazeCol) * 0.58, smoothstep(0.0, 0.3, g.x));
  float r = mix(uDotMin, uDotMax, sqrt(dq));
  float dotMask = 1.0 - smoothstep(r - aa/px, r + aa/px, length(f));
  vec3 dotCol = dq < 0.01 ? mix(uVoidColor, hazeCol, 0.35 + hq * 0.5) : ramp(min(dq + 0.1, 1.0), hazeCol);
  vec3 col = mix(bg, dotCol, dotMask);

  // Three depths of stars. Smooth subpixel motion keeps the smallest ones lit.
  vec2 delta = css - uPointer;
  vec2 push = delta * influence(delta) * uLensPush;
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    float depth = 0.3 + fl * 0.4;
    float gpx = px * (l == 2 ? 2.0 : 1.0);
    vec2 sp = css - push * depth - shift(depth) + vec2(0.0, uTime * uStarDrift * depth);
    vec2 id = floor(sp / gpx);
    vec2 fr = fract(sp / gpx) - 0.5;
    float prob = uStars * (l == 0 ? 0.009 : l == 1 ? 0.014 : 0.01);
    float h = hash12(id + fl * 71.3);
    if (h > 1.0 - prob) {
      float h2 = hash12(id * 1.7 + 3.1 + fl);
      float tw = 0.7 + 0.3 * sin(uTime * uTwinkle * (0.6 + h2 * 2.5) + h2 * 40.0);
      float rad = gpx * (0.13 + h2 * 0.23);
      float m = 1.0 - smoothstep(rad - aa, rad + aa, length(fr) * gpx);
      vec3 c = l == 0 ? uStarColor : mix(uHotColor, vec3(1.0), h2 * 0.65);
      col = mix(col, c, m * tw * (1.0 - g.x * 0.35));
    }
  }

  if (uPlanet.w > 0.5) {
    vec2 dc = cellC - uPlanet.xy - shift(0.8);
    float R = uPlanet.z;
    if (length(dc) < R) {
      vec2 n2 = dc / R;
      float z = sqrt(max(1.0 - dot(n2, n2), 0.0));
      float lit = clamp(dot(vec3(n2, z), normalize(vec3(-0.45, 0.55, 0.7))), 0.0, 1.0);
      float surf = fbm(vec2(n2.x * 1.4 + uTime * 0.015, n2.y * 4.2) * 1.6 + 9.0);
      float pd = clamp(lit * 1.05 - smoothstep(0.55, 0.75, surf) * 0.45 * (1.0 - lit * 0.5) + 0.05, 0.0, 1.0);
      float pq = floor(pd * L + dith) / L;
      vec3 pbg = mix(mix(uVoidColor, uWineColor, 0.35), uWineColor, pq);
      float pr = mix(0.2, 0.62, sqrt(pq));
      vec3 pdot = ramp(min(pq * 0.85 + 0.25, 1.0), hazeCol);
      col = mix(pbg, pdot, step(length(f), pr));
    }
  }

  vec2 vu = gl_FragCoord.xy / uRes - 0.5;
  col *= 1.0 - uVignette * smoothstep(0.35, 0.95, length(vu * vec2(uRes.x / uRes.y, 1.0) * 1.1));
  col += (hash12(floor(css)) - 0.5) * uGrain;
  frag = vec4(max(col, vec3(0.0)), 1.0);
}`

// Render the diffraction spikes only inside the small rectangle around
// each star. Even when the sky is full, the rest of the pixels skip this work.
const SPARK_VERT = `#version 300 es
layout(location = 0) in vec2 position;
uniform vec2 uRes;
uniform float uDpr, uTime, uTwinkle, uParallax;
uniform vec2 uLook;
uniform vec4 uSpark[${MAX_SPARKS}];
uniform vec4 uSparkB[${MAX_SPARKS}];
out vec2 delta;
flat out vec4 light;
void main(){
  vec4 s = uSpark[gl_InstanceID], b = uSparkB[gl_InstanceID];
  float age = uTime - s.w;
  float grow = smoothstep(0.0, 0.55, age) * (1.0 + 0.3 * exp(-age * 3.0) * sin(age * 13.0));
  float tw = 0.84 + 0.16 * sin(uTime * uTwinkle * 1.7 + b.y);
  float flare = grow * (1.0 + b.z * 0.6);
  float reach = s.z * tw * flare;
  float core = b.w * flare;
  light = vec4(reach, core, b.x, grow);
  delta = position * max(reach, core * 14.0);
  vec2 center = s.xy + uLook * uParallax * 1.2 * 28.0;
  gl_Position = vec4((center + delta) * 2.0 * uDpr / uRes - 1.0, 0.0, 1.0);
}`

const SPARK_FRAG = `#version 300 es
precision highp float;
in vec2 delta;
flat in vec4 light;
uniform float uDpr, uSpikeWidth;
uniform vec3 uHotColor, uStarColor;
out vec4 frag;
float spike(vec2 d, float reach, float w){
  vec2 rays = (1.0 - smoothstep(vec2(0.0), vec2(w), abs(d))) *
              max(1.0 - abs(d.yx) / max(reach, 1.0), 0.0);
  return max(rays.x, rays.y);
}

void main(){
  float reach = light.x, core = light.y, grow = light.w;
  vec3 tint = mix(uHotColor, uStarColor, light.z);
  float aa = 0.55 / uDpr;
  float th = uSpikeWidth * 0.65 + aa;
  vec2 rd = vec2(delta.x + delta.y, delta.x - delta.y) * 0.7071;
  float rays = max(spike(delta, reach, th), 0.55 * spike(rd, reach * 0.34, th));
  float disc = 1.0 - smoothstep(core - aa, core + aa, length(delta));
  float glow = exp(-length(delta) / max(core * 2.8, 1.0));
  vec3 halo = tint * (glow * 0.6 + 0.32 * spike(delta, reach * 0.6, th * 3.5));
  frag = vec4((mix(halo, tint, disc) + (tint + 0.3) * rays) * grow, disc * grow);
}`

export type Sparkle = {
  x: number
  y: number
  reach: number
  core: number
  tint: number
  phase: number
  born: number
  user: boolean
}

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function layoutSparkles(seed: number, count: number): Sparkle[] {
  const rand = mulberry32(seed)
  const out: Sparkle[] = []
  const n = Math.max(0, Math.min(Math.floor(count), MAX_SPARKS))
  for (let i = 0; i < n; i++) {
    const hero = i === 0
    const pale = i === 1
    let x = 0.5
    let y = 0.5
    for (let tries = 0; tries < 40; tries++) {
      x = 0.08 + 0.84 * rand()
      y = hero ? 0.58 + 0.28 * rand() : 0.08 + 0.84 * rand()
      if (out.every((s) => Math.hypot(s.x - x, s.y - y) > (hero ? 0.2 : 0.13))) break
    }
    out.push({
      x, y,
      reach: hero ? 0.155 + 0.05 * rand() : pale ? 0.08 + 0.03 * rand() : 0.025 + 0.055 * rand(),
      core: hero ? 0.012 : pale ? 0.008 : 0.003 + 0.005 * rand(),
      tint: pale ? 1 : 0,
      phase: rand() * 6.283,
      born: -10,
      user: false,
    })
  }
  return out
}

/** Keep the seeded sky, retiring the oldest added sparkle when the list fills. */
export function pushSparkle(list: Sparkle[], next: Sparkle, max = MAX_SPARKS): Sparkle[] {
  if (list.length < max) return [...list, next]
  const oldest = list.findIndex((s) => s.user)
  if (oldest === -1) return list
  return [...list.slice(0, oldest), ...list.slice(oldest + 1), next]
}

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace(/^#/, "")
  if (h.length === 3) h = h.split("").map((c) => c + c).join("")
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0]
  const v = parseInt(h, 16)
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]
}

export function driftPos(t: number) {
  const x = 0.5 + 0.32 * Math.sin(t * 0.21) + 0.1 * Math.sin(t * 0.077 + 1.3)
  const y = 0.5 + 0.26 * Math.cos(t * 0.17) + 0.12 * Math.cos(t * 0.053 + 4.2)
  return [Math.min(Math.max(x, 0.05), 0.95), Math.min(Math.max(y, 0.05), 0.95)]
}

function makePass(gl: WebGL2RenderingContext, source: string, vertex = VERT) {
  const program = gl.createProgram()
  if (!program) return null
  for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, source]] as const) {
    const shader = gl.createShader(type)
    if (!shader) {
      gl.deleteProgram(program)
      return null
    }
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) {
      console.error("halftone-nebula:", gl.getProgramInfoLog(program),
        gl.getAttachedShaders(program)?.map(shader => gl.getShaderInfoLog(shader)))
    }
    gl.deleteProgram(program)
    return null
  }

  const loc = (n: string) => gl.getUniformLocation(program, n)
  const slots = UNIFORMS.map(([k, kind]) => [loc(uName(k)), k, kind] as const)
  const u = {
    res: loc("uRes"), dpr: loc("uDpr"), time: loc("uTime"),
    pointer: loc("uPointer"), pointerOn: loc("uPointerOn"), look: loc("uLook"),
    sparkCount: loc("uSparkCount"), spark: loc("uSpark"), sparkB: loc("uSparkB"),
    ripple: loc("uRipple"), planet: loc("uPlanet"),
  }
  function configure(p: NebulaParams) {
    gl.useProgram(program)
    for (const [location, key, kind] of slots) {
      if (!location) continue
      if (kind === "c") gl.uniform3fv(location, hexToRgb(p[key] as string))
      else gl.uniform1f(location, p[key] as number)
    }
  }
  return { program, u, configure }
}

type PointerFrame = (x: number, y: number, strength: number, dt: number, lens: NebulaParams) => void

// Track through foreground text and outside the sky. The influence fades with
// distance, so crossing a DOM boundary never grabs or releases the stars.
function useSkyPointer(root: React.RefObject<HTMLElement | null>, enabled: boolean, lens: NebulaParams, onFrame?: PointerFrame) {
  const pointer = React.useRef({ x: 0, y: 0, strength: 0, updated: -Infinity })
  React.useEffect(() => {
    const sky = root.current
    if (!sky || !enabled) return
    const point = pointer.current
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    let targetX = 0, targetY = 0, strength = 0
    let last = 0, raf = 0, release = 0
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
      last = now
      const ease = 1 - Math.exp(-dt * 18)
      point.x += (targetX - point.x) * ease
      point.y += (targetY - point.y) * ease
      point.strength += (strength - point.strength) * (1 - Math.exp(-dt * 7))
      point.updated = now
      onFrame?.(point.x, point.y, point.strength, dt, lens)
      const moving = Math.hypot(point.x - targetX, point.y - targetY) > 0.1
      raf = moving || Math.abs(strength - point.strength) > 0.001 ? requestAnimationFrame(tick) : 0
    }
    const wake = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    const move = (event: PointerEvent) => {
      if (!event.isPrimary || motion.matches) return
      const bounds = sky.getBoundingClientRect()
      if (bounds.bottom < 0 || bounds.top > window.innerHeight) return
      clearTimeout(release)
      targetX = event.clientX - bounds.left
      targetY = event.clientY - bounds.top
      if (point.strength < 0.001) {
        point.x = targetX
        point.y = targetY
      }
      strength = 1
      wake()
    }
    const leave = () => {
      strength = 0
      wake()
    }
    const lift = (event: PointerEvent) => {
      if (event.pointerType === "touch") release = window.setTimeout(leave, 850)
    }
    const listeners = new AbortController()
    const passive = { passive: true, signal: listeners.signal }
    window.addEventListener("pointermove", move, passive)
    window.addEventListener("pointerdown", move, passive)
    window.addEventListener("pointerup", lift, passive)
    window.addEventListener("pointercancel", leave, passive)
    window.addEventListener("blur", leave, passive)
    window.addEventListener("scroll", leave, passive)
    document.documentElement.addEventListener("pointerleave", event => {
      if (event.pointerType !== "touch") leave()
    }, passive)
    return () => {
      listeners.abort()
      cancelAnimationFrame(raf)
      clearTimeout(release)
      point.strength = 0
      onFrame?.(point.x, point.y, 0, 1, lens)
    }
  }, [root, enabled, lens, onFrame])
  return pointer
}

export type HalftoneNebulaProps = {
  height?: string
  preset?: keyof typeof NEBULA_PRESETS
  params?: Partial<NebulaParams>
  interactive?: boolean
  touch?: "scroll" | "draw"
  maxDpr?: number
  paused?: boolean
  /** Use the same eased CSS coordinates for any overlaid artwork. */
  onPointerFrame?: PointerFrame
  children?: React.ReactNode
  className?: string
}

export default function HalftoneNebula({
  height = "100svh",
  preset = "crimson",
  params,
  interactive = true,
  touch = "scroll",
  maxDpr = 2,
  paused = false,
  onPointerFrame,
  children,
  className = "",
}: HalftoneNebulaProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const p = React.useMemo(() => ({ ...NEBULA_DEFAULTS, ...NEBULA_PRESETS[preset], ...params }), [preset, params])
  const pointer = useSkyPointer(rootRef, interactive && !paused, p, onPointerFrame)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = React.useState(false)
  const [generation, setGeneration] = React.useState(0)
  const options = React.useRef({ p, paused })
  const refresh = React.useRef<(() => void) | undefined>(undefined)
  React.useEffect(() => {
    options.current = { p, paused }
    refresh.current?.()
  }, [p, paused])

  React.useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current
    if (!root || !canvas) return

    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false })
    if (!gl) {
      setFailed(true)
      return
    }
    const field = makePass(gl, FIELD)
    const print = makePass(gl, FRAG)
    const stars = makePass(gl, SPARK_FRAG, SPARK_VERT)
    const quad = gl.createBuffer()
    const texture = gl.createTexture()
    const framebuffer = gl.createFramebuffer()
    function dispose() {
      if (field) gl?.deleteProgram(field.program)
      if (print) gl?.deleteProgram(print.program)
      if (stars) gl?.deleteProgram(stars.program)
      gl?.deleteBuffer(quad)
      gl?.deleteTexture(texture)
      gl?.deleteFramebuffer(framebuffer)
    }
    if (!field || !print || !stars || !texture || !framebuffer || !quad) {
      dispose()
      setFailed(true)
      return
    }
    const passes = [field, print, stars]
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)

    let cssW = 1
    let cssH = 1
    let cellsX = 0
    let cellsY = 0
    let config = options.current.p
    let sparks = layoutSparkles(config.seed, config.sparkles)
    // Attach offsets to the stars so retiring the oldest tap doesn't shift
    // the others into their neighbour's motion.
    const offsets = new WeakMap<Sparkle, { x: number, y: number, flare: number }>()
    const sparkA = new Float32Array(MAX_SPARKS * 4)
    const sparkB = new Float32Array(MAX_SPARKS * 4)
    const ripples = new Float32Array(MAX_RIPPLES * 4)
    let rippleNext = 0
    let time = 0
    let lastFrame = 0
    let raf = 0
    let visible = true
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)")
    const frozen = () => motion.matches || options.current.paused

    let lookX = 0, lookY = 0
    let lastTouched = -100
    // A completed click excludes cancelled gestures such as scrolling on touch.
    const onClick = (e: MouseEvent) => {
      if (!interactive || e.button !== 0 || (e.target as Element).closest("a,button,input,textarea,select,label,[role=button]")) return
      const r = canvas.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = 1 - (e.clientY - r.top) / r.height
      lastTouched = time
      const rand = Math.random()
      const offset = config.parallax * 1.2 * 28
      sparks = pushSparkle(sparks, {
        x: x - lookX * offset / cssW,
        y: y - lookY * offset / cssH,
        reach: 0.045 + 0.08 * rand,
        core: 0.006 + 0.006 * rand,
        tint: Math.random() < 0.35 ? 1 : 0,
        phase: Math.random() * 6.283,
        born: frozen() ? time - 10 : time,
        user: true,
      })
      if (frozen()) {
        paint(0)
      } else {
        ripples.set([x * cssW, y * cssH, time, 1], rippleNext * 4)
        rippleNext = (rippleNext + 1) % MAX_RIPPLES
      }
    }

    const paint = (dt: number) => {
      time += dt * config.speed
      // Ambient drift never hands off to the pointer. Its only effect on
      // positions is a soft radial push, measured from each resting point.
      const [driftX, driftY] = driftPos(time * 0.6)
      lookX = (driftX - 0.5) * 2
      lookY = (driftY - 0.5) * 2
      const { x, y, strength } = pointer.current
      const py = cssH - y
      const minSide = Math.min(cssW, cssH)
      const offset = config.parallax * 1.2 * 28
      const response = 1 - Math.exp(-dt * 13)
      for (let i = 0; i < sparks.length; i++) {
        const s = sparks[i]
        const reach = s.reach * minSide
        const dx = s.x * cssW + lookX * offset - x
        const dy = s.y * cssH + lookY * offset - py
        const near = strength * Math.exp(-(dx * dx + dy * dy) / (config.lensRadius ** 2))
        let displacement = offsets.get(s)
        if (!displacement) {
          displacement = { x: 0, y: 0, flare: 0 }
          offsets.set(s, displacement)
        }
        displacement.flare += (near - displacement.flare) * (1 - Math.exp(-dt * 8))
        const push = near * config.lensPush * 1.2
        // Ease the force as well as the pointer. A fast sweep can cross
        // a whole star in one frame and mustn't move it all at once.
        displacement.x += (dx * push - displacement.x) * response
        displacement.y += (dy * push - displacement.y) * response
        sparkA.set([s.x * cssW + displacement.x, s.y * cssH + displacement.y, reach, s.born], i * 4)
        sparkB.set([s.tint, s.phase, displacement.flare, Math.max(s.core * minSide, 1.5)], i * 4)
      }

      for (const { program, u } of passes) {
        const first = program === field.program
        gl.useProgram(program)
        gl.bindFramebuffer(gl.FRAMEBUFFER, first ? framebuffer : null)
        gl.viewport(0, 0, first ? cellsX : canvas.width, first ? cellsY : canvas.height)
        gl.uniform2f(u.res, canvas.width, canvas.height)
        gl.uniform1f(u.dpr, canvas.width / cssW)
        gl.uniform1f(u.time, time)
        gl.uniform2f(u.pointer, x, py)
        gl.uniform1f(u.pointerOn, strength)
        gl.uniform2f(u.look, lookX, lookY)
        gl.uniform1i(u.sparkCount, sparks.length)
        gl.uniform4fv(u.spark, sparkA)
        gl.uniform4fv(u.sparkB, sparkB)
        gl.uniform4fv(u.ripple, ripples)
        gl.uniform4f(u.planet, config.planetX * cssW, config.planetY * cssH, config.planetRadius * minSide, config.planet ? 1 : 0)
        if (program === stars.program) {
          gl.enable(gl.BLEND)
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sparks.length)
          gl.disable(gl.BLEND)
        } else {
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        }
      }
    }

    const resize = () => {
      cssW = Math.max(canvas.clientWidth, 1)
      cssH = Math.max(canvas.clientHeight, 1)
      const scale = Math.min(window.devicePixelRatio || 1, Math.max(maxDpr, 0.5), Math.sqrt(1500000 / (cssW * cssH)))
      const w = Math.max(1, Math.round(cssW * scale))
      const h = Math.max(1, Math.round(cssH * scale))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const cols = Math.ceil(cssW / Math.max(config.pixel, 1))
      const rows = Math.ceil((h * cssW / w) / Math.max(config.pixel, 1))
      if (cellsX !== cols || cellsY !== rows) {
        cellsX = cols
        cellsY = rows
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      }
      paint(0)
    }

    const frame = (now: number) => {
      const elapsed = now - lastFrame
      // Match the water at rest. Switch to display cadence while exploring.
      if (elapsed >= 1000 / 30 - 1 || time - lastTouched < 2.5 || now - pointer.current.updated < 300) {
        paint(Math.min(elapsed, 70) * 0.001)
        lastFrame = now
      }
      raf = requestAnimationFrame(frame)
    }
    const sync = () => {
      cancelAnimationFrame(raf)
      if (visible && !document.hidden && !frozen() && !gl.isContextLost()) {
        lastFrame = performance.now()
        raf = requestAnimationFrame(frame)
      }
    }
    const configure = () => {
      const next = options.current.p
      if (next.seed !== config.seed || next.sparkles !== config.sparkles) {
        sparks = [...layoutSparkles(next.seed, next.sparkles), ...sparks.filter(s => s.user)].slice(0, MAX_SPARKS)
      }
      config = next
      passes.forEach(pass => pass.configure(config))
      resize()
      sync()
    }
    const onLost = (event: Event) => {
      event.preventDefault()
      cancelAnimationFrame(raf)
      setFailed(true)
    }
    const onRestored = () => {
      setFailed(false)
      setGeneration(g => g + 1)
    }
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    const observer = new ResizeObserver(resize)
    refresh.current = configure
    configure()
    io.observe(root)
    observer.observe(canvas)
    motion.addEventListener("change", sync)
    document.addEventListener("visibilitychange", sync)
    root.addEventListener("click", onClick)
    canvas.addEventListener("webglcontextlost", onLost)
    canvas.addEventListener("webglcontextrestored", onRestored)
    return () => {
      refresh.current = undefined
      cancelAnimationFrame(raf)
      observer.disconnect()
      io.disconnect()
      motion.removeEventListener("change", sync)
      document.removeEventListener("visibilitychange", sync)
      root.removeEventListener("click", onClick)
      canvas.removeEventListener("webglcontextlost", onLost)
      canvas.removeEventListener("webglcontextrestored", onRestored)
      dispose()
    }
  }, [interactive, generation, maxDpr, pointer])

  return (
    <div
      ref={rootRef}
      className={`relative w-full overflow-hidden ${interactive ? "cursor-crosshair" : ""} ${className}`}
      style={{ height, touchAction: touch === "draw" ? "none" : "pan-y pinch-zoom" }}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 block h-full w-full" />
      {failed && <StillSky p={p} interactive={interactive} />}
      {children && <div className="pointer-events-none relative h-full w-full">{children}</div>}
    </div>
  )
}


// Keep the palette and tap-to-place stars on devices without WebGL2.
function StillSky({ p, interactive }: { p: NebulaParams, interactive: boolean }) {
  const [added, setAdded] = React.useState<number[][]>([])
  const dust = React.useMemo(() => {
    const random = mulberry32(p.seed)
    return Array.from({ length: 350 }, () => [random(), random(), random()])
  }, [p.seed])
  return (
    <svg aria-hidden="true" className="absolute inset-0 h-full w-full"
      style={{ background: `radial-gradient(ellipse at 72% 42%, ${p.wineColor}, ${p.hazeColor} 25%, ${p.voidColor} 65%)` }}
      onClick={e => {
        if (!interactive) return
        const rect = e.currentTarget.getBoundingClientRect()
        setAdded([...added.slice(-7), [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height]])
      }}>
      {dust.map(([x, y, r], i) =>
        <circle key={i} cx={`${x * 100}%`} cy={`${y * 100}%`} r={0.5 + r} opacity={0.25 + r * 0.7} fill={p.hotColor} />
      )}
      {[...layoutSparkles(p.seed, p.sparkles).map(s => [s.x, 1 - s.y]), ...added].map(([x, y], i) =>
        <svg key={i} x={`${x * 100}%`} y={`${y * 100}%`} overflow="visible" width="1" height="1">
          <path d="M0-15 1.5-1.5 13 0 1.5 1.5 0 15 -1.5 1.5 -13 0 -1.5-1.5Z" fill={p.starColor} />
        </svg>
      )}
    </svg>
  )
}
