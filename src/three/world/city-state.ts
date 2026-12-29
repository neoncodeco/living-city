import * as THREE from "three";
import { buildings } from "../city/district";

/** One row per building: height share, gap between floors, hidden floor, highlight. The last row is "no building". */
const n = buildings.length + 1;
export const stateData = new Float32Array(n * 4);
for (let i = 0; i < n; i++) stateData.set([1, 0, -1, 0], i * 4);
/** Status of the 40 Nodirpar flats: 0 available, 1 booked, 2 sold, 3 filtered out. */
export const unitData = new Float32Array(64 * 4);
const texture = (data: Float32Array, w: number) => { const t = new THREE.DataTexture(data as Float32Array<ArrayBuffer>, w, 1, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };

export const uniforms = {
  uState: { value: texture(stateData, n) }, uUnits: { value: texture(unitData, 64) }, uCount: { value: n },
  // The clock starts at a moment when the market junction is not crowded
  uTime: { value: 44 }, uHour: { value: 12 }, uNight: { value: 0 }, uWet: { value: 0 }, uSway: { value: 1 },
  /** Area kept free around an opened building, and how far trees and poles there have sunk. */
  uClear: { value: new THREE.Vector4(0, 0, 0, 0) }, uClearAmount: { value: 0 },
  /** Drawn window grilles are left out on phones. */
  uGrille: { value: 1 },
  uFocus: { value: new THREE.Vector4() }, uFocusOn: { value: 0 },
  uSkyTop: { value: new THREE.Color() }, uHaze: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: new THREE.Color() },
};
export const touchState = () => { uniforms.uState.value.needsUpdate = true; };
export const touchUnits = () => { uniforms.uUnits.value.needsUpdate = true; };

/** Moves each vertex with its building. Used by the visible surface and by its shadow. */
export const cityVertexHead = /* glsl */ `
  attribute vec4 aCol; attribute vec2 aInfo;
  uniform sampler2D uState; uniform int uCount; uniform float uTime; uniform float uSway; uniform vec4 uClear; uniform float uClearAmount;
  float clearing(vec2 p) { return step(uClear.x, p.x) * step(p.x, uClear.z) * step(uClear.y, p.y) * step(p.y, uClear.w) * uClearAmount; }
  vec4 buildingState() { return texelFetch(uState, ivec2(aInfo.x < 0.0 ? uCount - 1 : int(aInfo.x + 0.5), 0), 0); }
  void moveWithCity(inout vec3 p) {
    vec4 st = buildingState();
    if (aInfo.x >= 0.0) {
      p.y = p.y * st.r + st.g * max(aInfo.y, 0.0);
      if (abs(aInfo.y - st.b) < 0.5) p = vec3(0.0, -60.0, 0.0);
    } else if (p.y > 0.5) p.y = mix(p.y, 0.3, clearing(p.xz));
    if (abs(aCol.a - 6.0) < 0.5) p += vec3(sin(uTime * 1.7 + p.x * 1.9 + p.y), 0.0, cos(uTime * 1.4 + p.z * 1.7 + p.y)) * 0.07 * uSway;
  }`;
