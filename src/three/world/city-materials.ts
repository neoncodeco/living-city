import * as THREE from "three";
import { cityVertexHead, uniforms } from "./city-state";
import { once, track } from "./registry";

const noise = /* glsl */ `
  float hash1(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.03 + 7.1) * 0.28 + vnoise(p * 4.1 + 3.7) * 0.17; }`;
export { noise as noiseGlsl };

type Patch = { head?: string; begin?: string; fragHead?: string; color?: string; emissive?: string; rough?: string; normal?: string };
/** Adds our own drawing to a standard lit material, so light, shadow and haze stay consistent. */
export function patch<T extends THREE.Material>(m: T, key: string, p: Patch): T {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    if (p.head) s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${p.head}`);
    if (p.begin) s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>\n${p.begin}`);
    if (p.fragHead) s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\n${p.fragHead}`);
    if (p.color) s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n${p.color}`);
    if (p.rough) s.fragmentShader = s.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${p.rough}`);
    if (p.normal) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${p.normal}`);
    if (p.emissive) s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${p.emissive}`);
  };
  m.customProgramCacheKey = () => key;
  return track(m);
}
const varyings = "varying vec4 vCol; varying vec3 vP; varying vec3 vN; varying vec2 vInfo; varying float vHigh;";
const cityHead = `${cityVertexHead}\n${varyings}`;
const cityBegin = "vCol = aCol; vP = position; vN = normal; vInfo = aInfo; vec4 bs = buildingState(); vHigh = aInfo.x >= 0.0 ? bs.a : 0.0; moveWithCity(transformed);";

const solidColor = /* glsl */ `
  int kind = int(vCol.a + 0.5);
  vec3 base = pow(vCol.rgb / 255.0, vec3(2.2));
  vec3 an = abs(vN);
  vec2 m = an.y > 0.7 ? vP.xz : (an.x > an.z ? vP.zy : vP.xy);
  float fine = max(fwidth(m.x), fwidth(m.y));
  float own = floor(vInfo.x + 0.5) * 7.31;
  float big = fbm(m * 0.32 + own), small = vnoise(m * 2.7 + own);
  float up = vP.y;
  if (kind == 0 || kind == 8) {
    base *= 0.84 + 0.24 * big + 0.10 * small;
    if (an.y < 0.7) {
      // Monsoon streaks run down from ledges, and dust climbs the bottom of the wall.
      float streak = smoothstep(0.50, 0.86, vnoise(vec2(m.x * 1.9 + own, m.y * 0.10)) * 0.75 + small * 0.25);
      base = mix(base, base * vec3(0.50, 0.52, 0.47), streak * 0.52);
      base = mix(base, vec3(0.30, 0.25, 0.19), (1.0 - smoothstep(0.0, 1.5 + small, up)) * 0.38);
      float patchy = smoothstep(0.70, 0.82, fbm(m * 0.55 + own * 3.0));
      base = mix(base, base * vec3(0.78, 0.74, 0.70), patchy * 0.5);
    } else base = mix(base, vec3(0.24, 0.23, 0.20), smoothstep(0.45, 0.8, big) * 0.45);
  } else if (kind == 1) {
    vec2 b = m / vec2(0.30, 0.098); b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 f = abs(fract(b) - 0.5);
    float joint = max(smoothstep(0.42, 0.47, f.x), smoothstep(0.36, 0.44, f.y));
    float each = hash1(floor(b) + own);
    float near = 1.0 - smoothstep(0.03, 0.10, fine);
    base *= mix(1.0, 0.76 + 0.46 * each, near) * (0.86 + 0.24 * big);
    base = mix(base, vec3(0.36, 0.32, 0.27), joint * 0.62 * near + 0.10 * (1.0 - near));
    base = mix(base, vec3(0.28, 0.24, 0.19), (1.0 - smoothstep(0.0, 1.3, up)) * 0.3);
  } else if (kind == 2) {
    float rib = 0.5 + 0.5 * cos((an.y > 0.4 ? (an.x > an.z ? vP.z : vP.x) : m.x) * 41.0);
    base *= mix(0.9, 0.72 + 0.4 * rib, 1.0 - smoothstep(0.03, 0.08, fine)) * (0.85 + 0.3 * big);
    base = mix(base, vec3(0.23, 0.10, 0.045), smoothstep(0.52, 0.80, fbm(m * vec2(0.9, 0.45) + own)) * 0.8);
  } else if (kind == 4) {
    float plank = floor(m.y / 0.14), g = vnoise(vec2(m.x * 1.3 + plank * 3.1, m.y * 26.0));
    base *= 0.80 + 0.22 * hash1(vec2(plank, floor(m.x / 1.3 + hash1(vec2(plank, 2.0))))) + 0.14 * g * (1.0 - smoothstep(0.01, 0.04, fine));
  } else if (kind == 5 || kind == 12) {
    float s = kind == 5 ? 0.6 : 0.3; vec2 t = abs(fract(m / s) - 0.5);
    float line = smoothstep(0.482, 0.495, max(t.x, t.y)) * (1.0 - smoothstep(0.012, 0.05, fine));
    base *= 0.93 + 0.09 * hash1(floor(m / s)) + 0.05 * small; base = mix(base, base * 0.68, line);
  } else if (kind == 7) {
    float rib = abs(fract(m.y / 0.085) - 0.5) * 2.0; base *= mix(0.92, 0.7 + 0.42 * rib, 1.0 - smoothstep(0.02, 0.06, fine)) * (0.82 + 0.3 * big);
    base = mix(base, vec3(0.22, 0.11, 0.06), smoothstep(0.66, 0.84, big + small * 0.2) * 0.6);
  } else if (kind == 13) { base *= 0.86 + 0.18 * vnoise(m * 9.0); }
  else if (kind == 9) { base *= 0.7 + 0.6 * vnoise(m * 5.0); }
  else base *= 0.94 + 0.1 * small;
  if (vInfo.x >= 0.0 && an.y < 0.7) base *= mix(0.70, 1.0, smoothstep(0.0, 1.1, up));
  base = mix(base, base * 0.62, uWet * (kind == 6 || kind == 14 ? 0.2 : 0.55) * (an.y > 0.5 ? 1.0 : 0.6));
  base = mix(base, vec3(0.95, 0.72, 0.30), vHigh * 0.28);
  diffuseColor.rgb = base;`;

const glassColor = /* glsl */ `
  int type = int(vCol.a + 0.5);
  float house = floor(vInfo.x + 0.5), level = floor(vInfo.y + 0.5), seed = floor(vCol.r + 0.5) / 255.0; vec2 size = max(vCol.gb / 20.0, 0.1), q = vUv2 * size;
  float px = max(fwidth(q.x), fwidth(q.y));
  float h2 = hash1(vec2(seed * 91.7, house + 3.0)), h3 = hash1(vec2(seed * 37.1 + 5.0, level + house));
  if (type == 6) { vec2 a = vec2((vUv2.x - 0.5) * size.x, q.y - (size.y - size.x * 0.62)); if (a.y > 0.0 && length(vec2(a.x, a.y * 0.8)) > size.x * 0.5) discard; }
  vec3 frame = h2 > 0.62 ? vec3(0.62, 0.62, 0.58) : (h2 > 0.35 ? vec3(0.10, 0.17, 0.14) : vec3(0.19, 0.11, 0.07));
  vec2 edge = min(q, size - q);
  float panes = max(1.0, floor(size.x / 0.62 + 0.5)), bar = abs(fract(vUv2.x * panes) - 0.5);
  float line = max(1.0 - smoothstep(0.045, 0.045 + px, min(edge.x, edge.y)), smoothstep(0.5 - 0.035 * panes / size.x - px * panes / size.x, 0.5 - 0.02 * panes / size.x, bar) * step(1.5, panes));
  vec3 pane = mix(vec3(0.030, 0.040, 0.045), vec3(0.075, 0.085, 0.08), vnoise(q * 0.8 + seed * 30.0));
  float curtain = smoothstep(0.0, 0.03, abs(vUv2.x - 0.5) - mix(0.10, 0.40, h3)) * step(0.35, h2);
  vec3 cloth = 0.30 * (0.5 + 0.5 * cos(6.283 * (h3 + vec3(0.0, 0.18, 0.38)))) + 0.09;
  cloth *= 0.75 + 0.25 * sin(q.x * 46.0) * (1.0 - smoothstep(0.02, 0.08, px));
  if (type == 0) pane = mix(pane, cloth, curtain * 0.75);
  if (type == 1) {
    // Shops: a dim room with a back wall of goods, different in each one
    float trade = hash1(vec2(seed * 19.0, house)), rowH = trade < 0.3 ? 0.62 : 0.40, colW = trade < 0.3 ? 0.30 : (trade < 0.65 ? 0.24 : 0.15);
    vec2 cell = floor(vec2(q.x / colW, q.y / rowH)); float hc = hash1(cell + seed * 50.0), tone = hash1(vec2(trade * 31.0, cell.y + 2.0));
    vec3 stock = mix(vec3(0.30, 0.22, 0.13), vec3(0.34, 0.32, 0.27), hc); stock = mix(stock, 0.26 * (0.55 + 0.45 * cos(6.283 * (trade + tone * 0.35 + hc * 0.22 + vec3(0.0, 0.3, 0.62)))), trade < 0.3 ? 0.85 : 0.45);
    float in_ = 1.0 - smoothstep(0.05, 0.16, px), high = 0.55 + 0.4 * hash1(cell + 7.0); vec2 f = vec2(fract(q.x / colW), fract(q.y / rowH));
    float item = step(0.08, f.x) * step(f.x, 0.93) * step(f.y, high);
    vec3 wallCol = vec3(0.105, 0.095, 0.08); vec3 back = mix(wallCol, stock * (0.55 + 0.5 * f.y), mix(0.55, item, in_)); back = mix(back, vec3(0.07, 0.05, 0.035), step(0.93, f.y) * in_);
    float counter = step(q.y, 0.95) * step(abs(vUv2.x - 0.5), 0.34); back *= smoothstep(0.0, 0.5, q.y + 0.25) * 0.8;
    pane = mix(back, mix(vec3(0.16, 0.10, 0.06), vec3(0.20, 0.21, 0.20), step(0.88, q.y)), counter * 0.9);
    line = 1.0 - smoothstep(0.05, 0.05 + px, min(edge.x, edge.y));
  }
  if (type == 2) { frame = vec3(0.32, 0.34, 0.35); pane = vec3(0.045, 0.075, 0.085); }
  // The wall's thickness throws a shade on the top and one side of the pane.
  float shade = smoothstep(0.0, 0.32, size.y - q.y) * (0.6 + 0.4 * smoothstep(0.0, 0.2, q.x));
  if (type == 0 && uGrille > 0.5) { float v = abs(fract(q.x / 0.13) - 0.5) * 0.13, w = abs(fract(q.y / 0.46) - 0.5) * 0.46; float bars = max(1.0 - smoothstep(0.009, 0.009 + px, v), 1.0 - smoothstep(0.009, 0.009 + px, w)); pane = mix(pane, frame * 0.55, bars * 0.8 * (1.0 - smoothstep(0.05, 0.12, px)) + 0.12 * smoothstep(0.05, 0.12, px)); }
  diffuseColor.rgb = mix(pane * shade, frame * (0.75 + 0.25 * shade), line);
  glassLine = line; glassShade = shade;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.72, 0.30), vHigh * 0.25);`;
const glassGlow = /* glsl */ `
  float glow = 0.0; vec3 lamp = h2 > 0.45 ? vec3(1.0, 0.70, 0.38) : vec3(0.86, 0.95, 0.90);
  float evening = smoothstep(17.3, 19.6, uHour) * (1.0 - smoothstep(22.3, 24.5, uHour)) + smoothstep(4.6, 5.4, uHour) * (1.0 - smoothstep(6.0, 6.8, uHour)) * 0.5;
  float late = (uHour > 22.0 || uHour < 5.0) ? 0.10 : 0.0;
  // People come and go: each window makes up its mind again every half minute or so.
  float turn = hash1(vec2(seed * 53.0 + level, floor(uTime / 34.0 + h3 * 9.0) + house));
  if (type == 0) glow = step(turn, max(evening * 0.72, late)) * uNight;
  if (type == 1) glow = max(uNight * step(uHour, 22.6) * step(16.0, uHour), 0.08) * 1.0;
  if (type == 2) glow = step(turn, max(0.45 * (1.0 - smoothstep(18.5, 20.5, uHour)), 0.12)) * uNight;
  if (type == 5) glow = 0.55 * uNight;
  if (type == 6) glow = 0.75 * uNight;
  if (type == 4) {
    float status = texelFetch(uUnits, ivec2(int(vCol.r + 0.5), 0), 0).r;
    lamp = vec3(1.0, 0.72, 0.36);
    glow = status < 0.5 ? mix(0.34, 1.15, uNight) : (status < 1.5 ? mix(0.05, 0.20, uNight) : 0.0);
    if (status > 2.5) diffuseColor.rgb = vec3(0.16, 0.16, 0.155);
  }
  vec3 room = lamp * (0.45 + 0.75 * smoothstep(size.y * 0.1, size.y, q.y)) ;
  if (type == 0) room *= mix(vec3(1.0), 0.35 + 2.2 * cloth, curtain * 0.8);
  if (type == 1) room = lamp * (0.10 + 3.0 * pane);
  totalEmissiveRadiance += room * glow * (1.0 - glassLine) * mix(0.75, 1.0, glassShade);`;

const grilleColor = /* glsl */ `
  int gk = int(vCol.a + 0.5); float px = max(fwidth(vUv2.x), fwidth(vUv2.y)); float a = 0.0;
  // Bars averaged over the pixel, so thin iron fades with distance instead of sparkling
  #define LINE(v, step_, r) mix(clamp(((r) + 0.5 * px - abs(fract((v) / (step_) + 0.5) - 0.5) * (step_)) / px, 0.0, 1.0) * min(1.0, 2.0 * (r) / px + 0.15), 2.0 * (r) / (step_), smoothstep(0.35, 0.9, px / (step_)))
  if (gk == 0) a = max(LINE(vUv2.x, 0.125, 0.011), max(LINE(vUv2.y, 0.5, 0.014), LINE(vUv2.x + vUv2.y, 0.5, 0.008) * step(1.1, vUv2.y)));
  else if (gk == 1) a = max(LINE(vUv2.x, 0.12, 0.012), LINE(vUv2.y - 0.05, 0.9, 0.03));
  else if (gk == 2) a = max(max(LINE(vUv2.x, 1.5, 0.05), LINE(vUv2.y, 1.6, 0.045)), LINE(vUv2.x - vUv2.y, 6.2, 0.04));
  else if (gk == 3) a = max(LINE(vUv2.x, 0.16, 0.014), LINE(vUv2.y, 0.75, 0.02));
  else { vec2 b = vUv2 / vec2(0.36, 0.16); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = abs(fract(b) - 0.5); a = 1.0 - (1.0 - smoothstep(0.24, 0.24 + px * 3.0, f.x)) * (1.0 - smoothstep(0.36, 0.36 + px * 6.0, f.y)); a = mix(a, 0.6, smoothstep(0.08, 0.3, px)); }
  if (a < 0.02) discard;
  vec3 gb = pow(vCol.rgb / 255.0, vec3(2.2)) * (0.8 + 0.4 * vnoise(vP.xz * 1.3 + vP.y));
  diffuseColor = vec4(mix(gb, gb * 0.6, uWet * 0.5), a);`;

export const cityMaterials = () => once("city-materials", () => {
  const fragCity = `${noise}\n${varyings}\nuniform float uWet; uniform float uNight; uniform float uTime; uniform float uHour; uniform sampler2D uUnits;`;
  const uvHead = "varying vec2 vUv2;", withUv = `${cityHead}\n${uvHead}`, uvBegin = `${cityBegin} vUv2 = uv;`;
  const solid = patch(new THREE.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.55 }), "city-solid", {
    head: cityHead, begin: cityBegin, fragHead: fragCity, color: solidColor,
    rough: "if (kind == 3) roughnessFactor = 0.55; if (kind == 5 || kind == 12) roughnessFactor = 0.35; roughnessFactor = mix(roughnessFactor, 0.34, uWet * (an.y > 0.6 ? 0.8 : 0.3));",
    emissive: "if (kind == 10) totalEmissiveRadiance += base * uNight * 2.6; if (vInfo.x >= -0.5) totalEmissiveRadiance += base * vec3(1.0, 0.60, 0.30) * uNight * (0.62 * exp(-max(up, 0.0) / 2.6) * (0.45 + 0.9 * vnoise(vP.xz * 0.13 + 4.0)) + 0.035);",
  });
  const solidIn = patch(new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.6 }), "city-inside", {
    head: cityHead, begin: "vCol = aCol; vP = position; vN = normal; vInfo = vec2(-1.0, aInfo.y); vHigh = 0.0;", fragHead: `${fragCity}\nuniform vec4 uFocus; uniform float uFocusOn;`,
    color: solidColor.replace("base = mix(base, vec3(0.30, 0.25, 0.19), (1.0 - smoothstep(0.0, 1.5 + small, up)) * 0.38);", "").replace("streak * 0.52", "0.0").replace("patchy * 0.5", "0.0").replace("0.84 + 0.24 * big + 0.10 * small", "0.95 + 0.06 * big + 0.03 * small").replace("uWet * (kind", "0.0 * (kind")
      // Homes beside the chosen one fade to grey card
      .replace("diffuseColor.rgb = base;", "if (an.y < 0.7 && kind == 0) base *= mix(0.88, 1.0, smoothstep(0.0, 0.7, up)) * mix(1.0, 0.86, smoothstep(2.1, 2.95, up)); float beside = 1.0 - step(uFocus.x, vP.x) * step(vP.x, uFocus.z) * step(uFocus.y, vP.z) * step(vP.z, uFocus.w); base = mix(base, vec3(dot(base, vec3(0.3, 0.59, 0.11))) * 0.5 + 0.16, beside * uFocusOn * 0.86); diffuseColor.rgb = base;"),
    rough: "if (kind == 3) roughnessFactor = 0.5; if (kind == 5 || kind == 12) roughnessFactor = 0.32; if (kind == 4) roughnessFactor = 0.55;",
    emissive: "if (kind == 10) totalEmissiveRadiance += base * max(uNight, 0.25) * 2.0; totalEmissiveRadiance += base * vec3(1.0, 0.82, 0.60) * uNight * 0.34;",
  });
  const glass = patch(new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0, envMapIntensity: 1.1 }), "city-glass", {
    head: withUv, begin: uvBegin, fragHead: `${fragCity}\n${uvHead}\nuniform float uGrille; float glassLine; float glassShade;`, color: glassColor,
    rough: "roughnessFactor = mix(0.12, 0.7, glassLine); if (type == 1) roughnessFactor = 0.85;", emissive: glassGlow,
  });
  const grille = patch(new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide, transparent: true, depthWrite: false }), "city-grille", {
    head: withUv, begin: uvBegin, fragHead: `${fragCity}\n${uvHead}`, color: grilleColor,
  });
  const depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), "city-depth", { head: cityVertexHead, begin: "moveWithCity(transformed);" });
  return { solid, solidIn, glass, grille, depth };
});
export type CityMaterials = ReturnType<typeof cityMaterials>;
export const signMaterial = (map: THREE.Texture) => once("sign-material", () => patch(new THREE.MeshStandardMaterial({ map, roughness: 0.75, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 1 }), "city-sign", {
  head: cityHead, begin: cityBegin, fragHead: `${varyings}\nuniform float uNight; uniform float uHour;`, emissive: "totalEmissiveRadiance *= uNight * 0.62 * step(uHour, 22.8) * step(6.0, uHour);",
}));
