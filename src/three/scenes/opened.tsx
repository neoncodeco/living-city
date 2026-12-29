"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Locale } from "@/i18n/messages";
import { roomName } from "@/i18n/rooms";
import { matchesFilters } from "@/schemas/filters";
import { motion } from "../camera/director";
import { fanGeometry } from "../build/movers";
import { buildInterior, type CutMode } from "../build/interior";
import { buildingById, drawerRise, floorUse, floorY, frontOf, planOf, toWorld, type Building } from "../city/district";
import { extractFlat } from "../plan/extract";
import { centre, feet, roomSize } from "../plan/geometry";
import type { FloorPlan } from "../plan/types";
import { featuredUnit, useWorld } from "../store";
import { cityMaterials } from "../world/city-materials";
import { uniforms } from "../world/city-state";
import { once, track } from "../world/registry";
import { Tag } from "../world/tags";
import { homeOpen } from "../camera/views";

export const drawerTravel = (b: Building) => b.d + 5;
const paneLook = () => once("pane-look", () => track(new THREE.MeshStandardMaterial({ color: "#dfeaea", transparent: true, opacity: 0.13, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide })));

/** Rooms, walls and furniture of one floor. Made when it opens and thrown away when it closes. */
function FloorModel({ plan, mode, at, height, seed, wall, brick }: { plan: FloorPlan; mode: CutMode; at: { x: number; z: number; turn: number }; height: number; seed: number; wall: string; brick: boolean }) {
  const mat = cityMaterials(), invalidate = useThree((s) => s.invalidate);
  const { x, z, turn } = at;
  const made = useMemo(() => {
    const i = buildInterior(plan, mode, { x, z, turn, height, seed, wall, brick });
    const fans = mode === "plan" || !i.fans.length ? null : new THREE.InstancedMesh(fanGeometry(), mat.solidIn, i.fans.length);
    const spots = i.fans.map(([a, b]) => { const [px, pz] = toWorld({ x, z, turn: turn as 0 | 1 | 2 | 3 }, a, b); return [px, pz] as const; });
    return { solid: i.solid.build(), pane: i.pane.build(), grille: i.grille.build(), fans, spots };
  }, [plan, mode, x, z, turn, height, seed, wall, brick, mat]);
  useEffect(() => () => { made.solid.dispose(); made.pane.dispose(); made.grille.dispose(); made.fans?.geometry.dispose(); made.fans?.dispose(); }, [made]);
  useLayoutEffect(() => { motion.castersChanged = true; invalidate(); }, [made, invalidate]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(() => {
    if (!made.fans) return;
    made.spots.forEach(([a, b], i) => { o.position.set(a, height - 0.38, b); o.rotation.y = uniforms.uTime.value * (6.5 + (i % 3)) + i; o.updateMatrix(); made.fans!.setMatrixAt(i, o.matrix); });
    made.fans.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <mesh name="rooms" geometry={made.solid} material={mat.solidIn} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={made.grille} material={mat.grille} frustumCulled={false} renderOrder={2} />
      <mesh geometry={made.pane} material={paneLook()} frustumCulled={false} renderOrder={2} />
      {made.fans && <primitive object={made.fans} />}
    </>
  );
}

/** Dimension lines in the manner of a drawing: a thin line, two ticks and the length. */
function Dimensions({ b, plan, flat }: { b: Building; plan: FloorPlan; flat: string | null }) {
  const g = plan.flats.find((f) => f.id === flat)?.gross ?? { x: -plan.w / 2, z: -plan.d / 2, w: plan.w, d: plan.d };
  const y = 1.3, off = 1.9, front = g.z + g.d / 2 >= 0 ? 1 : -1, sideways = g.x + g.w / 2 >= 0 && g.x > -plan.w / 2 + 0.01 ? 1 : -1;
  const geometry = useMemo(() => {
    const p: number[] = [], add = (a: [number, number], c: [number, number]) => { for (const q of [a, c]) { const [wx, wz] = toWorld(b, q[0], q[1]); p.push(wx, y, wz); } };
    const z = front > 0 ? g.z + g.d + off : g.z - off, x = sideways > 0 ? g.x + g.w + off : g.x - off;
    add([g.x, z], [g.x + g.w, z]); add([x, g.z], [x, g.z + g.d]);
    for (const e of [g.x, g.x + g.w]) { add([e, z - front * (off - 0.3)], [e, z + front * 0.3]); add([e - 0.18, z + 0.18], [e + 0.18, z - 0.18]); }
    for (const e of [g.z, g.z + g.d]) { add([x - sideways * (off - 0.3), e], [x + sideways * 0.3, e]); add([x - 0.18, e + 0.18], [x + 0.18, e - 0.18]); }
    const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); return q;
  }, [b, g.x, g.z, g.w, g.d, front, sideways]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const [ax, az] = toWorld(b, g.x + g.w / 2, front > 0 ? g.z + g.d + off : g.z - off), [cx, cz] = toWorld(b, sideways > 0 ? g.x + g.w + off : g.x - off, g.z + g.d / 2);
  return (
    <>
      <lineSegments geometry={geometry} material={once("dimension-look", () => track(new THREE.LineBasicMaterial({ color: "#b3261e", depthTest: false })))} renderOrder={9} />
      <Tag kind="measure" position={[ax, y, az]} text={feet(g.w)} /><Tag kind="measure" position={[cx, y, cz]} text={feet(g.d)} />
    </>
  );
}

export function OpenedFloor({ locale }: { locale: Locale }) {
  const s = useWorld();
  const story = s.view === "tour" && s.tour > 2.25 && s.tour < 4.75, tourUnit = story ? featuredUnit(s.project) : null;
  const b = story ? buildingById("nodirpar") : buildingById(s.building), floor = story ? (tourUnit?.floor ?? null) : s.floor;
  const walking = story ? s.tour > 3.5 : s.mode === "walk", mode: CutMode = walking ? "full" : !story && s.mode === "plan" ? "plan" : "model";
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!group.current || !b || floor === null) return;
    const t = useWorld.getState(), v = walking ? 0 : t.view === "tour" ? homeOpen(t.tour) : motion.drawer, [fx, fz] = frontOf(b), d = v * drawerTravel(b);
    group.current.position.set(fx * d, floorY(b, floor) + v * drawerRise(b, floor) + motion.gap * floor + 0.02, fz * d);
  }, -1);
  const only = !story && !walking && b && floor !== null ? s.flat : null;
  useLayoutEffect(() => {
    const own = only && b && floor !== null ? planOf(b, floor).rooms.filter((r) => r.flat === only) : [];
    uniforms.uFocusOn.value = own.length ? 1 : 0;
    if (!own.length || !b) return;
    const pts = own.flatMap((r) => [toWorld(b, r.x, r.z), toWorld(b, r.x + r.w, r.z + r.d)]), xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
    uniforms.uFocus.value.set(Math.min(...xs) - 0.12, Math.min(...zs) - 0.12, Math.max(...xs) + 0.12, Math.max(...zs) + 0.12);
  }, [b, floor, only]);
  if (!b || floor === null) return null;
  const plan = planOf(b, floor), flat = story ? null : s.flat, h = floorY(b, floor + 1) - floorY(b, floor) - 0.22;
  const showRooms = !story && !walking && (flat !== null || floorUse(b, floor) !== "flats"), showFlats = !story && !walking && flat === null && floorUse(b, floor) === "flats";
  return (
    <group ref={group} name="opened-floor">
      <FloorModel key={`${b.id}-${floor}`} plan={plan} mode={mode} at={b} height={h} seed={b.seed + floor * 13} wall={b.wall} brick={b.brick} />
      {walking && <mesh rotation={[Math.PI / 2, 0, 0]} position={[b.x, h, b.z]} material={once("ceiling", () => track(new THREE.MeshStandardMaterial({ color: "#dedbd0", roughness: 1 })))} castShadow><planeGeometry args={b.turn % 2 ? [b.d - 0.3, b.w - 0.3] : [b.w - 0.3, b.d - 0.3]} /></mesh>}
      {/* A plain sheet under the plan, so that it reads as a drawing */}
      {mode === "plan" && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.x, -0.3, b.z]} material={once("sheet", () => track(new THREE.MeshBasicMaterial({ color: "#dfe2de", fog: false, toneMapped: false })))}><planeGeometry args={[400, 400]} /></mesh>}
      {showFlats && plan.flats.map((f) => { const [x, z] = toWorld(b, ...centre(f.gross)), unit = b.kind === "nodirpar" ? s.project?.units.find((u) => u.code === f.name) : null; return <Tag key={f.id} position={[x, 1.3, z]} lift={34} text={unit ? `${f.name} ${statusWord[locale][unit.status]}` : `${locale === "bn" ? "ফ্ল্যাট" : "Flat"} ${f.name}`} faint={unit ? !matchesFilters(unit, s.filters) : false} />; })}
      {showRooms && plan.rooms.filter((r) => (flat ? r.flat === flat : !["duct", "stair", "lobby"].includes(r.key))).filter((r) => r.w * r.d > 3 || s.mode === "plan").map((r) => { const [x, z] = toWorld(b, ...centre(r)); return <Tag key={r.id} kind="room" position={[x, 1.25, z]} text={roomName(r, locale)} detail={s.mode === "plan" ? roomSize(plan, r).text.replace(" x ", " ×\u00a0") : undefined} selected={s.room === r.id} span={s.mode === "plan" ? r.w : Math.sqrt(r.w * r.d) * 1.15} />; })}
      {!story && s.mode === "plan" && <Dimensions b={b} plan={plan} flat={flat} />}
    </group>
  );
}
const statusWord = { en: { available: "available", booked: "booked", sold: "sold" }, bn: { available: "খালি", booked: "বুকড", sold: "বিক্রি হয়েছে" } };

/** Saved flats side by side on a table outside the city. */
export const TRAY = { x: 0, y: 1.2, z: -210 };
export function Tray({ locale }: { locale: Locale }) {
  const show = useWorld((s) => s.view === "compare"), saved = useWorld((s) => s.shortlist);
  const b = buildingById("nodirpar")!;
  if (!show) return null;
  const list = saved.slice(0, 2);
  return (
    <group position={[TRAY.x, TRAY.y, TRAY.z]} name="shortlist-tray">
      <mesh receiveShadow castShadow position={[0, -0.9, 0]} material={once("tray-look", () => track(new THREE.MeshStandardMaterial({ color: "#aeb0a9", roughness: 0.95 })))}><boxGeometry args={[44, 1.3, 19]} /></mesh>
      {list.map((code, i) => { const floor = Number.parseInt(code), id = code.slice(-1), full = planOf(b, floor), x = list.length === 1 ? 0 : i ? 10.6 : -10.6; if (!full.flats.some((f) => f.id === id)) return null; return <TrayFlat key={code} plan={full} id={id} x={x} label={`${locale === "bn" ? "ফ্ল্যাট" : "Flat"} ${code}`} seed={b.seed + floor * 13} wall={b.wall} />; })}
    </group>
  );
}
function TrayFlat({ plan, id, x, label, seed, wall }: { plan: FloorPlan; id: string; x: number; label: string; seed: number; wall: string }) {
  const one = useMemo(() => extractFlat(plan, id), [plan, id]), back = one.rooms.some((r) => r.key === "veranda" && r.z < 0);
  return <group position={[x, 0, 0]}><FloorModel plan={one} mode="model" at={{ x: 0, z: 0, turn: back ? 2 : 0 }} height={2.9} seed={seed} wall={wall} brick /><Tag position={[0, 1.2, 7.2]} text={label} /></group>;
}
