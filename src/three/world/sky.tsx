"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { noiseGlsl } from "./city-materials";
import { uniforms } from "./city-state";

interface Key { h: number; top: string; haze: string; sun: string; sunI: number; fill: string; hemi: number; env: number; night: number }
const keys: Key[] = [
  { h: 0, top: "#0d1b2c", haze: "#24384c", sun: "#a9c4e6", sunI: 1.9, fill: "#5f82a8", hemi: 1.05, env: 0.5, night: 1 },
  { h: 4.8, top: "#16273a", haze: "#354c60", sun: "#a9c4e6", sunI: 1.8, fill: "#6787a8", hemi: 1.05, env: 0.5, night: 1 },
  { h: 5.9, top: "#4d6580", haze: "#c79f85", sun: "#ffb98a", sunI: 1.5, fill: "#a9b0bd", hemi: 0.8, env: 0.6, night: 0.5 },
  { h: 7.4, top: "#6d8fb0", haze: "#d9c8ac", sun: "#ffd9a8", sunI: 3.0, fill: "#c8d2da", hemi: 0.85, env: 0.8, night: 0 },
  { h: 11.5, top: "#5786b4", haze: "#d8d3c2", sun: "#fff1da", sunI: 3.9, fill: "#cfdce6", hemi: 0.9, env: 0.9, night: 0 },
  { h: 15, top: "#5c87b0", haze: "#dccfb4", sun: "#ffe6bf", sunI: 3.7, fill: "#cfd8df", hemi: 0.88, env: 0.85, night: 0 },
  { h: 16.7, top: "#6681a0", haze: "#e0bf98", sun: "#ffc88e", sunI: 3.2, fill: "#c4c4c8", hemi: 0.8, env: 0.75, night: 0.05 },
  { h: 17.6, top: "#4c5f80", haze: "#dc9c72", sun: "#ff9f62", sunI: 2.0, fill: "#a39ca8", hemi: 0.76, env: 0.6, night: 0.45 },
  { h: 18.5, top: "#2a4260", haze: "#94807d", sun: "#a9b6d2", sunI: 1.3, fill: "#7288a6", hemi: 1.0, env: 0.55, night: 0.85 },
  { h: 19.6, top: "#132439", haze: "#304a60", sun: "#a9c4e6", sunI: 1.9, fill: "#6186ad", hemi: 1.05, env: 0.5, night: 1 },
  { h: 24, top: "#0d1b2c", haze: "#24384c", sun: "#a9c4e6", sunI: 1.9, fill: "#5f82a8", hemi: 1.05, env: 0.5, night: 1 },
];
export interface Sky { top: THREE.Color; haze: THREE.Color; sun: THREE.Color; fill: THREE.Color; sunI: number; hemi: number; env: number; night: number; dir: THREE.Vector3; real: THREE.Vector3 }
const C = () => new THREE.Color();
export const emptySky = (): Sky => ({ top: C(), haze: C(), sun: C(), fill: C(), sunI: 0, hemi: 0, env: 0, night: 0, dir: new THREE.Vector3(0, 1, 0), real: new THREE.Vector3(0, 1, 0) });
const LAT = (23.8 * Math.PI) / 180, other = C(), moon = new THREE.Vector3(0.5, 0.62, 0.6).normalize();
/** Sun path for Dhaka's latitude at the equinox: rises east, passes south, sets west. */
export function sunDirection(hour: number, out = new THREE.Vector3()): THREE.Vector3 {
  const a = ((hour - 12) / 12) * Math.PI;
  return out.set(-Math.sin(a), Math.cos(a) * Math.cos(LAT), Math.cos(a) * Math.sin(LAT) + 0.12).normalize();
}
export function skyAt(hour: number, rain: number, out: Sky): Sky {
  const h = ((hour % 24) + 24) % 24, i = Math.max(1, keys.findIndex((k) => k.h >= h)), a = keys[i - 1], b = keys[i], t = (h - a.h) / (b.h - a.h), mix = (x: number, y: number) => x + (y - x) * t;
  for (const k of ["top", "haze", "sun", "fill"] as const) out[k].set(a[k]).lerp(other.set(b[k]), t);
  out.night = mix(a.night, b.night);
  out.sunI = mix(a.sunI, b.sunI) * (1 - rain * 0.78);
  out.hemi = mix(a.hemi, b.hemi) * (1 + rain * 0.3);
  out.env = mix(a.env, b.env);
  const dark = out.night > 0.5;
  out.top.lerp(other.set(dark ? "#121b24" : "#6f7f8a"), rain * 0.85); out.haze.lerp(other.set(dark ? "#26313a" : "#a3aca9"), rain * 0.85); out.fill.lerp(other.set(dark ? "#4a5c6c" : "#b4bfc4"), rain * 0.6);
  out.night = Math.max(out.night, rain * 0.28);
  sunDirection(h, out.real); out.dir.copy(out.real);
  // Low sun is held a little above the horizon for long shadows that still fit; then the moon takes over.
  if (out.dir.y < 0.17) { const m = Math.min(1, (0.17 - out.dir.y) / 0.16); out.dir.y = 0.17; out.dir.lerp(moon, m).normalize(); }
  return out;
}

const skyFragment = /* glsl */ `
  ${noiseGlsl}
  varying vec3 vDir; uniform vec3 uSkyTop; uniform vec3 uHaze; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uNight; uniform float uTime; uniform float uWet;
  void main() {
    vec3 d = normalize(vDir); float e = max(d.y, 0.0), sun = max(dot(d, normalize(uSunDir)), 0.0);
    vec3 col = mix(uHaze, uSkyTop, 1.0 - exp(-e * 4.2));
    col += uSunColor * (pow(sun, 420.0) * 3.0 * (1.0 - uNight) + pow(sun, 24.0) * 0.20 + pow(sun, 5.0) * 0.10) * (1.0 - uWet * 0.9) * (1.0 - uNight * 0.75);
    if (d.y > 0.012) {
      vec2 p = d.xz / (d.y + 0.16) * 1.15 + uTime * vec2(0.0035, 0.0012);
      float base = fbm(p * 0.9 + 3.0) * 0.62 + fbm(p * 2.7) * 0.38, cover = mix(0.53, 0.30, uWet);
      float c = smoothstep(cover, cover + 0.22, base), lit = smoothstep(cover, cover + 0.34, fbm((p + normalize(uSunDir.xz + 0.001) * 0.12) * 0.9 + 3.0) * 0.62 + fbm(p * 2.7) * 0.38);
      vec3 cloud = mix(mix(vec3(1.0), uSunColor, 0.35) * mix(1.02, 0.12, uNight), mix(uSkyTop, uHaze, 0.55) * mix(0.92, 0.9, uNight), lit * 0.75);
      cloud = mix(cloud, uHaze * 0.82, uWet * 0.75);
      col = mix(col, cloud, c * smoothstep(0.012, 0.16, d.y) * 0.86);
      vec2 s = floor(d.xz / (d.y + 0.35) * 210.0); col += vec3(0.8, 0.85, 1.0) * step(0.9972, hash1(s)) * hash1(s + 4.0) * uNight * (1.0 - c) * (1.0 - uWet) * smoothstep(0.1, 0.4, d.y);
    }
    // Far edge of the city, nearly lost in haze
    float a = atan(d.x, d.z) * 34.0;
    for (int i = 0; i < 2; i++) { float f = float(i), k = a * (1.0 + f * 0.7) + f * 31.0, w = hash1(vec2(floor(k), 3.0 + f)), top = (0.010 + 0.030 * w * w + 0.006 * vnoise(vec2(k * 0.13, f))) * (1.0 - f * 0.35); float inside = step(d.y, top) * step(-0.004, d.y); col = mix(col, mix(uHaze, uSkyTop, 0.22 + 0.16 * f) * 0.93, inside * 0.42); col += vec3(1.0, 0.75, 0.42) * inside * step(0.95, hash1(vec2(floor(k * 9.0), floor(d.y * 900.0)))) * uNight * 0.10; }
    if (d.y < 0.0) col = mix(col, uHaze, smoothstep(0.0, -0.02, d.y));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const makeDome = () => new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms, vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: skyFragment }));

/** The sky itself, which also lights reflections. That copy is refreshed only when the hour has moved on. */
export function SkyDome() {
  const { gl, scene, invalidate } = useThree();
  const dome = useMemo(() => makeDome(), []);
  const last = useRef({ hour: -9, wet: -1, at: 0 });
  const tools = useMemo(() => { const pmrem = new THREE.PMREMGenerator(gl), room = new THREE.Scene(), copy = makeDome(); copy.material.toneMapped = false; copy.scale.setScalar(0.05); room.add(copy); return { pmrem, room, copy, target: null as THREE.WebGLRenderTarget | null }; }, [gl]);
  useFrame(({ camera }) => {
    dome.position.copy(camera.position);
    const now = performance.now(), l = last.current, hour = uniforms.uHour.value, wet = uniforms.uWet.value;
    if (now - l.at > 300 && (Math.abs(hour - l.hour) > 0.35 || Math.abs(wet - l.wet) > 0.3)) {
      last.current = { hour, wet, at: now };
      const old = tools.target;
      tools.target = tools.pmrem.fromScene(tools.room, 0.02, 0.1, 100);
      scene.environment = tools.target.texture;
      old?.dispose();
      invalidate();
    }
  }, 0);
  useEffect(() => () => { scene.environment = null; tools.target?.dispose(); tools.pmrem.dispose(); for (const m of [dome, tools.copy]) { m.geometry.dispose(); m.material.dispose(); } }, [dome, scene, tools]);
  return <primitive object={dome} renderOrder={-10} frustumCulled={false} />;
}
