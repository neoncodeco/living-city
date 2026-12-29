"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { buildings, LAND, riverZ, RIVER_HALF } from "../city/district";
import { newBins } from "../build/bin";
import { buildExterior } from "../build/exterior";
import { leafSheet, plantGeometry, plants, type Species } from "../build/plants";
import { BASE_DEPTH, buildGroundworks, groundGeometry, groundMap, signSheet, WATER_Y } from "../build/terrain";
import { useWorld } from "../store";
import { cityMaterials, noiseGlsl, patch, signMaterial } from "../world/city-materials";
import { once, track } from "../world/registry";

const groundLook = (map: THREE.Texture) => once(`ground-look-${map.uuid}`, () => patch(new THREE.MeshStandardMaterial({ map, roughness: 0.95, envMapIntensity: 0.7 }), "ground", {
  head: "varying vec3 vP;", begin: "vP = position;", fragHead: `${noiseGlsl}\nvarying vec3 vP; uniform float uWet; float puddle;`,
  color: `float gx = max(fwidth(vP.x), fwidth(vP.z)); diffuseColor.rgb *= 0.88 + 0.24 * mix(0.5, vnoise(vP.xz * 7.0) * 0.6 + vnoise(vP.xz * 23.0) * 0.4, 1.0 - smoothstep(0.03, 0.25, gx)); diffuseColor.rgb *= 0.86 + 0.26 * fbm(vP.xz * 0.16);
    puddle = smoothstep(0.60, 0.66, fbm(vP.xz * 0.45 + 9.0)) * uWet * 0.8; diffuseColor.rgb *= 1.0 - uWet * 0.42; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, puddle * (1.0 - 0.7 * smoothstep(0.05, 0.16, gx)));`,
  rough: "roughnessFactor = mix(mix(0.95, 0.42, uWet), 0.06, puddle);",
}));
const waterLook = () => once("water-look", () => patch(new THREE.MeshStandardMaterial({ color: "#5d6a55", roughness: 0.12, metalness: 0, envMapIntensity: 0.5 }), "water", {
  head: "varying vec3 vP; attribute float aShore; varying float vShore;", begin: "vP = position; vShore = aShore;",
  fragHead: `${noiseGlsl}\nvarying vec3 vP; varying float vShore; uniform float uTime; uniform float uWet; uniform vec3 uHaze; uniform vec3 uSkyTop; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uNight;`,
  color: "float silt = fbm(vP.xz * vec2(0.05, 0.16) + vec2(uTime * 0.02, 0.0)); diffuseColor.rgb = mix(vec3(0.045, 0.075, 0.072), vec3(0.105, 0.115, 0.088), silt * 0.8 + vShore * 0.5);",
  normal: `vec2 wp = vP.xz; float fade = 1.0 - smoothstep(0.05, 0.6, max(fwidth(wp.x), fwidth(wp.y)));
    #define WAVE(q) (vnoise((q) * vec2(0.55, 1.5) + vec2(-uTime * 0.55, uTime * 0.10)) * 0.55 + vnoise((q) * vec2(1.6, 3.4) + vec2(-uTime * 0.95, -uTime * 0.22)) * 0.28 + vnoise((q) * 6.5 + vec2(uTime * 0.7, uTime * 0.9)) * (0.10 + 0.30 * uWet))
    float w0 = WAVE(wp), wx = WAVE(wp + vec2(0.12, 0.0)), wz = WAVE(wp + vec2(0.0, 0.12)); vec3 wn = normalize(vec3((w0 - wx) * 1.5 * (0.35 + 0.65 * fade), 1.0, (w0 - wz) * 1.5 * (0.35 + 0.65 * fade))); normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);`,
  rough: "roughnessFactor = mix(0.10, 0.24, uWet) + vShore * 0.1;",
  // The sky lies on the water at a low angle, and the sun or moon breaks up on the ripples
  emissive: `vec3 look = normalize(vViewPosition), bounce = reflect(-look, normal); float graze = pow(1.0 - max(dot(normal, look), 0.0), 3.0);
    totalEmissiveRadiance += mix(uSkyTop, uHaze, 0.35 + 0.5 * graze) * (0.07 + 0.62 * graze) + mix(uSkyTop, uHaze, 0.6) * smoothstep(0.52, 0.72, w0) * 0.10;
    totalEmissiveRadiance += uSunColor * pow(max(dot(bounce, normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz)), 0.0), 160.0) * (1.0 - uWet) * mix(1.3, 0.5, uNight);`,
}));
const plainLook = () => once("plain-look", () => patch(new THREE.MeshStandardMaterial({ color: "#7d8159", roughness: 1 }), "plain", {
  head: "varying vec3 vP;", begin: "vP = position;", fragHead: `${noiseGlsl}\nvarying vec3 vP;`,
  color: "vec2 f = vP.xy * 0.018; float plot = fbm(f * 2.6); float pond = smoothstep(0.52, 0.60, fbm(f * 0.9 + 5.0)); diffuseColor.rgb = mix(mix(vec3(0.21, 0.225, 0.14), vec3(0.29, 0.275, 0.18), plot), vec3(0.24, 0.27, 0.25), pond * 0.7);",
}));
const leafLook = () => once("leaf-look", () => {
  const map = leafSheet(), head = "attribute vec4 iPlant; varying vec4 vPlant; uniform float uTime; uniform float uSway; uniform vec4 uClear; uniform float uClearAmount;";
  const move = `vec3 at = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; float high = transformed.y;
    float gust = sin(uTime * 0.9 + at.x * 0.11 + at.z * 0.07) * 0.6 + sin(uTime * 2.3 + at.x) * 0.4;
    transformed.xz += vec2(gust, gust * 0.6) * 0.013 * high * high * 0.35 * uSway + vec2(sin(uTime * 3.1 + position.x * 5.0 + at.z), cos(uTime * 2.7 + position.z * 5.0 + at.x)) * 0.018 * step(1.4, high) * uSway;
    float inClear = step(uClear.x, at.x) * step(at.x, uClear.z) * step(uClear.y, at.z) * step(at.z, uClear.w) * uClearAmount; transformed *= 1.0 - inClear;`;
  const leaf = patch(new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.4 }), "leaf", {
    head, begin: `${move} vPlant = iPlant;`, fragHead: "varying vec4 vPlant; uniform float uNight; uniform float uWet;",
    // Cards are lit by the shape of the whole crown, not by which way each one faces
    normal: "normal = normalize(vNormal);", color: "diffuseColor.rgb *= mix(vec3(0.80, 0.86, 0.78), vec3(1.16, 1.10, 0.92), vPlant.x) * (1.0 - uWet * 0.2);",
    emissive: "totalEmissiveRadiance += diffuseColor.rgb * 0.10 * (1.0 - uNight);",
  });
  const depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42 }), "leaf-depth", { head, begin: move });
  return { leaf, depth };
});

function Trees({ fine }: { fine: boolean }) {
  const look = leafLook();
  const groups = useMemo(() => {
    const all = plants().filter((_, i) => fine || i % 3 !== 1), o = new THREE.Object3D();
    return (["mango", "flame", "coconut", "banana", "shrub"] as Species[]).map((kind) => {
      const list = all.filter((p) => p.kind === kind), g = plantGeometry(kind, fine).clone(), extra = new Float32Array(list.length * 4);
      const mesh = new THREE.InstancedMesh(g, look.leaf, list.length);
      list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.r, 0); o.scale.set(p.s, p.s * (0.9 + p.tint * 0.25), p.s); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); extra.set([p.tint, p.r, 0, 0], i * 4); });
      g.setAttribute("iPlant", new THREE.InstancedBufferAttribute(extra, 4));
      mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = look.depth; mesh.frustumCulled = false; mesh.name = `trees-${kind}`;
      return mesh;
    });
  }, [fine, look]);
  useEffect(() => () => groups.forEach((m) => { m.geometry.dispose(); m.dispose(); }), [groups]);
  return groups.map((m) => <primitive key={m.name} object={m} />);
}

/** Streets, houses, river and trees. All of it is a handful of draw calls. */
export function Land() {
  const fine = useWorld((s) => s.level === "high");
  const mat = cityMaterials();
  const built = useMemo(() => {
    const bins = newBins();
    for (const b of buildings) buildExterior(b, bins, { fine });
    const cables = buildGroundworks(bins.solid, bins.grille, fine);
    const wires = new THREE.BufferGeometry(); wires.setAttribute("position", new THREE.Float32BufferAttribute(cables, 3));
    const water = new THREE.BufferGeometry(), p: number[] = [], shore: number[] = [], idx: number[] = [], n = 90;
    for (let i = 0; i <= n; i++) { const x = -LAND.x - 0.02 + ((2 * LAND.x + 0.04) * i) / n; for (const [k, s] of [[-1, 1], [-0.7, 0], [0.7, 0], [1, 1]]) { p.push(x, WATER_Y, riverZ(x) + k * (RIVER_HALF - 0.5)); shore.push(s); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k; idx.push(a, a + 1, a + 5, a, a + 5, a + 4); }
    water.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); water.setAttribute("aShore", new THREE.Float32BufferAttribute(shore, 1)); water.setAttribute("normal", new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); water.setIndex(idx);
    return { solid: bins.solid.build(), glass: bins.glass.build(), grille: bins.grille.build(), sign: bins.sign.build(), wires, water };
  }, [fine]);
  useEffect(() => () => Object.values(built).forEach((g) => g.dispose()), [built]);
  const map = groundMap(fine ? 4096 : 2048);
  return (
    <group name="district">
      <mesh name="solid" geometry={built.solid} material={mat.solid} customDepthMaterial={mat.depth} castShadow receiveShadow frustumCulled={false} />
      <mesh name="glass" geometry={built.glass} material={mat.glass} receiveShadow frustumCulled={false} />
      <mesh name="grille" geometry={built.grille} material={mat.grille} receiveShadow frustumCulled={false} renderOrder={2} />
      <mesh name="signs" geometry={built.sign} material={signMaterial(signSheet())} receiveShadow frustumCulled={false} />
      <mesh name="ground" geometry={groundGeometry()} material={groundLook(map)} receiveShadow />
      <mesh name="water" geometry={built.water} material={waterLook()} receiveShadow />
      <lineSegments name="cables" geometry={built.wires} material={once("cable", () => track(new THREE.LineBasicMaterial({ color: "#2a2b2a", transparent: true, opacity: 0.5 })))} />
      <mesh name="plain" position={[0, BASE_DEPTH + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={once("plain", () => track(new THREE.CircleGeometry(860, 48)))} material={plainLook()} />
      <Trees fine={fine} />
    </group>
  );
}
