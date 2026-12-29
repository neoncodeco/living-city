"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildings, floorUse, toWorld, heightOf } from "../city/district";
import { craneGeometry, birdGeometry, boatGeometry, personGeometry, umbrellaGeometry, vehicleGeometry } from "../build/movers";
import { poles, WATER_Y } from "../build/terrain";
import { Bin, K } from "../build/bin";
import { boats, GROUND, standers, vehicles, vehicleSize, walkers, type Pose, type VehicleKind } from "../sim/movers";
import { useWorld } from "../store";
import { patch } from "../world/city-materials";
import { uniforms } from "../world/city-state";
import { once, track } from "../world/registry";

/** One material draws every moving thing. Limbs and wings swing in the shader. */
const moverLook = () => once("mover-look", () => patch(new THREE.MeshStandardMaterial({ roughness: 0.75, envMapIntensity: 0.6 }), "mover", {
  head: `attribute vec4 aCol; attribute vec2 aInfo; attribute vec3 iTint; attribute vec3 iTint2; attribute vec3 iData; varying vec4 vCol; varying vec3 vT; varying vec3 vT2; varying float vFlat;
    void swing(inout vec3 p, float pivot, float a) { float s = sin(a), c = cos(a); vec2 q = vec2(p.y - pivot, p.z); p.y = pivot + q.x * c - q.y * s; p.z = q.x * s + q.y * c; }`,
  begin: `vCol = aCol; vT = iTint; vT2 = iTint2; int part = int(aInfo.y + 0.5);
    if (iData.z > 1.5) { float f = sin(iData.x) * iData.y; if (part > 0) transformed.y += abs(transformed.x) * f; }
    else if (iData.z > 0.5) { float a = sin(iData.x) * max(iData.y, 0.0); if (part == 1) swing(transformed, 0.82, a); if (part == 2) swing(transformed, 0.82, -a); if (part == 3) swing(transformed, 1.34, -a * 0.8); if (part == 4) swing(transformed, 1.34, a * 0.8);
      // Below zero, the second number is a pose instead of a stride: sitting, on the phone, holding something
      if (iData.y < -2.5) { if (part == 3) swing(transformed, 1.34, -1.05); if (part == 4) swing(transformed, 1.34, -0.8); }
      else if (iData.y < -1.5) { if (part == 4) swing(transformed, 1.34, -2.35); }
      else if (iData.y < -0.5) { if (part == 1) swing(transformed, 0.82, -1.18); if (part == 2) swing(transformed, 0.82, -1.0); if (part > 2) swing(transformed, 1.34, -0.55); transformed.y -= 0.76; } }`,
  fragHead: "varying vec4 vCol; varying vec3 vT; varying vec3 vT2; uniform float uNight; uniform float uWet;",
  color: "int kind = int(vCol.a + 0.5); vec3 base = pow(vCol.rgb / 255.0, vec3(2.2)); if (kind == 11 || kind == 14) base *= vT; if (kind == 15) base *= vT2; diffuseColor.rgb = base;",
  emissive: "if (kind == 10) totalEmissiveRadiance += base * uNight * 3.2;", rough: "if (kind == 11) roughnessFactor = mix(0.42, 0.2, uWet);",
}));
const soft = (inner: string) => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, inner); r.addColorStop(0.45, inner.replace(/[\d.]+\)$/, "0.45)")); r.addColorStop(1, inner.replace(/[\d.]+\)$/, "0)")); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return track(new THREE.CanvasTexture(c)); };
const flat = () => once("flat-quad", () => { const g = track(new THREE.PlaneGeometry(1, 1)); g.rotateX(-Math.PI / 2); return g; });

const paint: Record<VehicleKind, string[]> = { car: ["#c9c9c4", "#e2e0d8", "#5a1f1f", "#26303a", "#7f8688", "#a8a79b", "#33474f", "#8a7a5e"], van: ["#dedbd0", "#c2c6c6", "#5c6d72", "#cfc6ab", "#dedbd0", "#7a2a22", "#e6e3d8", "#9ba39c"], bus: ["#8c2f27", "#c9c2ae", "#2e5d73", "#3f6b45", "#b5842a", "#6a3a52"], cng: ["#ffffff"], rickshaw: ["#a52a2a", "#1f6a68", "#26428a", "#b5651d", "#7a2262", "#1d6b3a", "#b0892a", "#8a1f3a"] };
const tops = ["#d9d5c8", "#7d2f3a", "#355a78", "#b08a3a", "#4f6b4a", "#8a4f77", "#c9b99a", "#2f3a48", "#a5553d", "#5f7f86", "#e3dfd2", "#6b4a35", "#9a3040", "#3c6a5a", "#c27f8f", "#44505a"], lowers = ["#3a3f48", "#5b4a39", "#2c3138", "#7d7461", "#4a5a68", "#8a4f77", "#6b6a5e", "#2f3a48"];

interface Swarm { mesh: THREE.InstancedMesh; data: THREE.InstancedBufferAttribute }
function swarm(g: THREE.BufferGeometry, n: number, name: string, tint: (i: number) => [string, string], mode: number): Swarm {
  const mesh = new THREE.InstancedMesh(g, moverLook(), Math.max(1, n)), a = new Float32Array(n * 3), b = new Float32Array(n * 3), d = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const [p, q] = tint(i); c.set(p).toArray(a, i * 3); c.set(q).toArray(b, i * 3); d[i * 3 + 2] = mode; }
  g.setAttribute("iTint", new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute("iTint2", new THREE.InstancedBufferAttribute(b, 3));
  const data = new THREE.InstancedBufferAttribute(d, 3); data.setUsage(THREE.DynamicDrawUsage); g.setAttribute("iData", data);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = name; mesh.count = n;
  return { mesh, data };
}
const hash = (i: number) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
/** How busy the streets are through the day. */
export const crowd = (h: number) => (h < 5 ? 0.1 : h < 7 ? 0.1 + 0.4 * ((h - 5) / 2) : h < 21 ? 1 - 0.25 * Math.max(0, 1 - Math.abs(h - 14) / 2) : h < 23.5 ? 1 - 0.85 * ((h - 21) / 2.5) : 0.12);

export function Life() {
  const fine = useWorld((s) => s.level === "high");
  const world = useMemo(() => {
    // Phones get every second vehicle and every third person
    const cars = vehicles.map((v, i) => ({ v, i })).filter(({ i }) => fine || i % 2 === 0), folk = walkers.map((w, i) => ({ w, i })).filter(({ i }) => fine || i % 3 === 0), still = standers.map((s, i) => ({ s, i })).filter(({ i }) => fine || i % 2 === 0);
    const kinds = (["car", "van", "bus", "cng", "rickshaw"] as VehicleKind[]).map((kind) => { const list = cars.filter(({ v }) => v.kind === kind); return { kind, list, ...swarm(vehicleGeometry(kind), list.length, `traffic-${kind}`, (i) => [paint[kind][(kind === "bus" ? i : list[i].v.tint) % paint[kind].length], lowers[list[i].v.tint]], 0) }; });
    const people = swarm(personGeometry(), folk.length + still.length, "people", (i) => { const l = i < folk.length ? folk[i].w.look : still[i - folk.length].s.look, school = i >= folk.length && still[i - folk.length].s.place === "yard"; return school ? ["#e6e6de", "#33507a"] : [tops[(l + i) % 16], lowers[(l * 3 + i) % 8]]; }, 1);
    const umbrellas = swarm(umbrellaGeometry(), folk.length, "umbrellas", (i) => [["#23262a", "#2b3550", "#6a2430", "#23262a", "#2f4f45"][i % 5], "#ffffff"], 0);
    const craft = (["nouka", "launch"] as const).map((kind) => { const list = boats.filter((b) => b.kind === kind); return { kind, list, ...swarm(boatGeometry(kind), list.length, `boats-${kind}`, (i) => [tops[(i * 3) % 16], lowers[i % 8]], 0) }; });
    const birds = swarm(birdGeometry(), fine ? 22 : 9, "birds", () => ["#ffffff", "#ffffff"], 2);
    const shade = new THREE.InstancedMesh(flat(), once("shade-look", () => track(new THREE.MeshBasicMaterial({ map: soft("rgba(12,10,8,0.62)"), transparent: true, depthWrite: false }))), cars.length + folk.length + still.length);
    const wakes = new THREE.InstancedMesh(flat(), once("wake-look", () => track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms, vertexShader: "varying vec2 q; varying float vSeed; void main() { q = uv; vSeed = instanceMatrix[3].x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 q; varying float vSeed; uniform float uTime; uniform float uNight; uniform vec3 uHaze; void main() { float back = q.y, side = abs(q.x - 0.5) * 2.0, arm = back * 0.92 + 0.06; float edge = smoothstep(0.13, 0.0, abs(side - arm)) + 0.35 * smoothstep(0.10, 0.0, abs(side - arm * 0.55)); float churn = smoothstep(0.25, 0.0, side) * (1.0 - back) * 0.8; float r = 0.65 + 0.35 * sin(back * 38.0 - uTime * 5.0 + side * 9.0 + vSeed); gl_FragColor = vec4(uHaze * 1.05 + 0.08, (edge * r + churn) * (1.0 - back) * 0.42 * (1.0 - uNight * 0.6)); }" }))), boats.length);
    // Light pools: street lamps, shop fronts, then one per vehicle
    const fixed: { x: number; z: number; r: number; c: string }[] = [];
    for (const p of poles().flat()) if (p.lamp) fixed.push({ x: p.lamp[0], z: p.lamp[1], r: 17, c: "#ffa24d" });
    for (const b of buildings) if (floorUse(b, 0) === "shops") for (let i = 0; i < 3; i++) { const [x, z] = toWorld(b, ((i - 1) * b.w) / 3.2, b.d / 2 + 1.6); fixed.push({ x, z, r: 8.5, c: i % 2 ? "#dfeee0" : "#ffd9a0" }); } else if (b.kind === "mosque" || b.kind === "nodirpar") for (const k of [-0.25, 0.25]) { const [x, z] = toWorld(b, b.w * k, b.d / 2 + 2); fixed.push({ x, z, r: 14, c: "#ffd9a0" }); }
    const glow = new THREE.InstancedMesh(flat(), once("glow-look", () => patch(new THREE.MeshBasicMaterial({ map: soft("rgba(255,255,255,0.9)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), "glow", { fragHead: "uniform float uNight;", color: "diffuseColor.a *= uNight * uNight * 0.62;" })), fixed.length + cars.length);
    const o = new THREE.Object3D(), c = new THREE.Color();
    fixed.forEach((f, i) => { o.position.set(f.x, GROUND + 0.05, f.z); o.scale.set(f.r, 1, f.r); o.rotation.set(0, 0, 0); o.updateMatrix(); glow.setMatrixAt(i, o.matrix); glow.setColorAt(i, c.set(f.c)); });
    cars.forEach((_, i) => glow.setColorAt(fixed.length + i, c.set("#ffe9c4")));
    for (const m of [shade, wakes, glow]) { m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
    shade.name = "shade"; wakes.name = "wakes"; glow.name = "glow"; glow.renderOrder = 3; shade.renderOrder = 1;
    const site = buildings.find((b) => b.kind === "construction")!, crane = swarm(craneGeometry(), 1, "crane", () => ["#ffffff", "#ffffff"], 0);
    const mast = (() => { const b = new Bin(), top = heightOf(site) + 13; for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) b.bar([x, 0, z], [x, top, z], 0.07, "#c79a2f"); for (let y = 0; y < top - 1; y += 1.5) for (const s of [-1, 1]) { const f = (y / 1.5) % 2 ? s : -s; b.bar([-0.6 * f, y, 0.6 * s], [0.6 * f, y + 1.5, 0.6 * s], 0.035, "#c79a2f"); b.bar([0.6 * s, y, -0.6 * f], [0.6 * s, y + 1.5, 0.6 * f], 0.035, "#c79a2f"); } b.box(0, 0, 0, 2.6, 0.5, 2.6, "#8f8b81", K.concrete); const s = swarm(b.build(), 1, "crane-mast", () => ["#ffffff", "#ffffff"], 0), [x, z] = toWorld(site, -site.w * 0.24, 0); o.position.set(x, 0, z); o.scale.setScalar(1); o.rotation.set(0, 0, 0); o.updateMatrix(); s.mesh.setMatrixAt(0, o.matrix); crane.mesh.userData = { x, y: top, z }; return s; })();
    const all: THREE.InstancedMesh[] = [...kinds.map((k) => k.mesh), people.mesh, umbrellas.mesh, ...craft.map((k) => k.mesh), birds.mesh, crane.mesh, mast.mesh, shade, wakes, glow];
    return { cars, folk, still, kinds, people, umbrellas, craft, birds, crane, mast, site, shade, wakes, glow, fixed: fixed.length, all };
  }, [fine]);
  useEffect(() => () => { for (const m of world.all) { if (m.geometry !== flat()) m.geometry.dispose(); m.dispose(); } }, [world]);
  const pose = useRef<Pose>({ x: 0, z: 0, heading: 0, speed: 0 });
  const o = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    const s = useWorld.getState(), t = uniforms.uTime.value, hour = uniforms.uHour.value, wet = uniforms.uWet.value, busy = crowd(hour) * (1 - wet * 0.25), walk = crowd(hour) * (1 - wet * 0.5), p = pose.current;
    const put = (m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, h: number, sc = 1, sz = sc) => { o.position.set(x, y, z); o.rotation.set(0, h, 0); o.scale.set(sc, sc, sz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    let k = 0, lamp = world.fixed;
    for (const g of world.kinds) {
      g.list.forEach(({ v, i }, n) => {
        v.route.at(t + v.phase, p);
        const on = hash(i) < busy ? 1 : 0, size = vehicleSize[v.kind];
        put(g.mesh, n, p.x, 0.02, p.z, p.heading, on);
        o.position.y = 0.035; o.scale.set(size.w * 1.5 * on, 1, size.l * 1.28 * on); o.updateMatrix(); world.shade.setMatrixAt(k++, o.matrix);
        const reach = v.slow ? 0 : on; o.position.set(p.x + Math.sin(p.heading) * (size.l / 2 + 3.6), 0.06, p.z + Math.cos(p.heading) * (size.l / 2 + 3.6)); o.scale.set(4.6 * reach, 1, 8 * reach); o.updateMatrix(); world.glow.setMatrixAt(lamp++, o.matrix);
      });
      g.mesh.instanceMatrix.needsUpdate = true;
    }
    const d = world.people.data.array as Float32Array;
    world.folk.forEach(({ w, i }, n) => {
      w.route.at(t + w.phase, p);
      const on = hash(i + 500) < walk ? 1 : 0, y = w.y(p.x, p.z), tall = 0.88 + hash(i) * 0.2;
      put(world.people.mesh, n, p.x, y, p.z, p.heading, on * tall); d[n * 3] = (t + w.phase) * w.pace * (3.9 + hash(i + 31) * 1.1) + hash(i + 77) * 6.28; d[n * 3 + 1] = (0.3 + hash(i + 13) * 0.26) * Math.min(1, 0.45 + w.pace * 0.5);
      put(world.umbrellas.mesh, n, p.x, y, p.z, p.heading, on * tall * (wet > 0.25 && i % 7 ? Math.min(1, wet * 1.6) : 0));
      put(world.shade, k++, p.x, y + 0.03, p.z, 0, on * 0.95);
    });
    world.still.forEach(({ s: w, i }, n) => {
      const j = world.folk.length + n, open = w.place === "yard" ? hour > 8 && hour < 16.5 && wet < 0.3 : w.place === "roof" ? hour > 6 && hour < 19 && wet < 0.3 : hash(i + 900) < walk;
      put(world.people.mesh, j, w.x, w.y, w.z, w.heading + Math.sin(t * 0.21 + i) * 0.35, open ? (w.place === "yard" ? 0.78 : 0.95) : 0); d[j * 3] = t * (w.place === "yard" ? 3 : 0.8) + i; d[j * 3 + 1] = w.place === "yard" ? 0.3 : { stand: 0.05, sit: -1, phone: -2, hold: -3 }[w.pose];
      put(world.shade, k++, w.x, w.y + 0.03, w.z, 0, open ? 0.95 : 0);
    });
    world.people.mesh.instanceMatrix.needsUpdate = world.umbrellas.mesh.instanceMatrix.needsUpdate = world.people.data.needsUpdate = true;
    let w = 0;
    for (const g of world.craft) { g.list.forEach((b, n) => { b.route.at(t + b.phase, p); const big = g.kind === "launch", bob = Math.sin(t * 1.1 + n * 2) * 0.05; o.position.set(p.x, WATER_Y + (big ? 0.55 : 0.32) + bob, p.z); o.rotation.set(Math.sin(t * 0.8 + n) * 0.012, p.heading, Math.sin(t * 0.9 + n * 1.7) * (big ? 0.012 : 0.035)); o.scale.setScalar(1); o.updateMatrix(); g.mesh.setMatrixAt(n, o.matrix); const l = big ? 20 : 7; o.position.set(p.x - Math.sin(p.heading) * l * 0.42, WATER_Y + 0.05, p.z - Math.cos(p.heading) * l * 0.42); o.rotation.set(0, p.heading, 0); o.scale.set(big ? 7.5 : 2.8, 1, l); o.updateMatrix(); world.wakes.setMatrixAt(w++, o.matrix); }); g.mesh.instanceMatrix.needsUpdate = true; }
    world.wakes.instanceMatrix.needsUpdate = world.shade.instanceMatrix.needsUpdate = world.glow.instanceMatrix.needsUpdate = true;
    const bd = world.birds.data.array as Float32Array, fly = hour > 5 && hour < 18.6 && wet < 0.4 ? 1.25 : 0;
    for (let i = 0; i < world.birds.mesh.count; i++) { const flock = i % 3, a = t * (0.055 + flock * 0.012) + flock * 2.1 + Math.floor(i / 3) * 0.045, rx = 70 + flock * 18, rz = 34 + flock * 8, cx = [-10, 30, -40][flock], cz = [44, 10, 62][flock]; const x = cx + Math.cos(a) * rx + hash(i) * 7, z = cz + Math.sin(a * 1.0) * rz + hash(i + 9) * 6; put(world.birds.mesh, i, x, 30 + flock * 7 + Math.sin(t * 0.4 + i) * 1.6 + hash(i + 4) * 4, z, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), fly); bd[i * 3] = t * (7 + hash(i) * 2) + i * 1.3; bd[i * 3 + 1] = Math.sin(t * 0.5 + i) > -0.2 ? 0.65 : 0.12; }
    world.birds.mesh.instanceMatrix.needsUpdate = world.birds.data.needsUpdate = true;
    const c = world.crane.mesh.userData as { x: number; y: number; z: number }, hide = s.building === world.site.id && s.floor !== null ? 0.0001 : 1;
    put(world.crane.mesh, 0, c.x, c.y, c.z, 0.7 + Math.sin(t * 0.045) * 1.15, hide); world.crane.mesh.instanceMatrix.needsUpdate = true;
    world.mast.mesh.visible = hide === 1;
  }, 0);
  return world.all.map((m) => <primitive key={m.name} object={m} />);
}
