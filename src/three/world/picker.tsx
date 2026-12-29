"use client";

import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import * as THREE from "three";
import type { Locale } from "@/i18n/messages";
import { motion } from "../camera/director";
import { buildingById, buildings, drawerRise, floorUse, floorY, footprint, frontOf, heightOf, kindNames, planOf, type Building } from "../city/district";
import { useWorld } from "../store";
import { stateData } from "./city-state";
import { Tag } from "./tags";

type Hit = { building: Building; y: number } | null;
/** Finds what a pointer is over by testing plain boxes, which is far cheaper than testing the drawn shapes. */
function hitCity(ray: THREE.Ray): Hit {
  let best: Hit = null, near = Infinity;
  const box = new THREE.Box3(), at = new THREE.Vector3();
  for (const b of buildings) {
    if (stateData[b.index * 4] < 0.5) continue;
    const f = footprint(b, 0.4), gap = stateData[b.index * 4 + 1] * b.storeys;
    box.min.set(f.x, 0, f.z); box.max.set(f.x + f.w, heightOf(b) + gap, f.z + f.d);
    if (ray.intersectBox(box, at)) { const d = at.distanceTo(ray.origin); if (d < near) { near = d; best = { building: b, y: at.y }; } }
  }
  return best;
}
export function Picker({ locale, onOpen }: { locale: Locale; onOpen: (id: string) => void }) {
  const { gl, camera } = useThree(), hover = useWorld((s) => s.hover), b = buildingById(hover);
  useEffect(() => {
    const el = gl.domElement, caster = new THREE.Raycaster(), p = new THREE.Vector2(), plane = new THREE.Plane(), at = new THREE.Vector3();
    let from: [number, number] | null = null, frame = 0;
    const aim = (e: PointerEvent) => { const r = el.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); caster.setFromCamera(p, camera); return caster.ray; };
    /** Room or home under the pointer on the open floor. */
    const onFloor = (ray: THREE.Ray) => {
      const s = useWorld.getState(), host = buildingById(s.building);
      if (!host || s.floor === null || s.mode === "walk" || s.view === "tour") return null;
      const d = motion.drawer * (host.d + 5), [fx, fz] = frontOf(host);
      plane.set(new THREE.Vector3(0, 1, 0), -(floorY(host, s.floor) + motion.drawer * drawerRise(host, s.floor) + motion.gap * s.floor + 0.6));
      if (!ray.intersectPlane(plane, at)) return null;
      const wx = at.x - fx * d - host.x, wz = at.z - fz * d - host.z, [c, q] = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)[host.turn], x = wx * c - wz * q, z = wx * q + wz * c;
      return planOf(host, s.floor).rooms.find((r) => x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d) ?? null;
    };
    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse" || frame) return; frame = requestAnimationFrame(() => { frame = 0; const s = useWorld.getState(); if (s.mode === "walk" || s.view === "compare" || (s.floor !== null && s.view !== "tour")) { s.setHover(null); el.style.cursor = s.floor !== null && onFloor(aim(e)) ? "pointer" : ""; return; } const h = hitCity(aim(e)); s.setHover(h && h.building.id !== s.building ? h.building.id : null); el.style.cursor = h ? "pointer" : ""; }); };
    const leave = () => useWorld.getState().setHover(null);
    const down = (e: PointerEvent) => { from = [e.clientX, e.clientY]; };
    const up = (e: PointerEvent) => {
      if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 7) { from = null; return; }
      from = null;
      const s = useWorld.getState(); if (s.view === "compare" || s.mode === "walk") return;
      const ray = aim(e), room = onFloor(ray), host = buildingById(s.building);
      if (room && host && s.floor !== null) { if (floorUse(host, s.floor) === "flats" && s.flat !== room.flat) { if (room.flat) s.pickFlat(room.flat); } else s.pickRoom(room.id); return; }
      if (s.floor !== null && s.view !== "tour") return;
      const h = hitCity(ray); if (!h) return;
      if (s.view !== "tour" && h.building.id === s.building) { let f = 0; for (let i = 0; i < h.building.storeys; i++) if (h.y > floorY(h.building, i) + stateData[h.building.index * 4 + 1] * i) f = i; s.pickFloor(f); } else onOpen(h.building.id);
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave); el.addEventListener("pointerdown", down); el.addEventListener("pointerup", up);
    return () => { cancelAnimationFrame(frame); el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); el.removeEventListener("pointerdown", down); el.removeEventListener("pointerup", up); };
  }, [gl, camera, onOpen]);
  if (!b) return null;
  return <Tag position={[b.x, heightOf(b) + 0.5, b.z]} lift={46} text={locale === "bn" ? b.nameBn : b.name} detail={kindNames[b.kind][locale === "bn" ? 1 : 0]} />;
}
