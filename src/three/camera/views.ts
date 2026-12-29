import type { ProjectView } from "@/schemas/property";
import { buildingById, buildings, drawerRise, floorUse, floorY, footprint, frontOf, heightOf, planOf, toWorld, type Building } from "../city/district";
import { standIn } from "../build/interior";
import { centre } from "../plan/geometry";
import { currentHour, featuredUnit, type LookMode, type ViewKind } from "../store";

type V3 = [number, number, number];
export interface Shot {
  pos: V3; target: V3; fov: number;
  /** Half-width of the area that needs sharp shadows. */
  focus: number;
  hour: number;
  /** Share of the picture kept free for text at the left (-) or right (+). */
  shift: number;
  /** Shots with different keys are joined by a cut, not a flight. */
  cut: string;
  walk?: boolean; plan?: V3;
  /** Metres between floors, and which floor stands open. */
  gap: number; open: { building: string; floor: number } | null;
}
export interface ViewInput { project: ProjectView | null; view: ViewKind; tour: number; building: string | null; floor: number | null; flat: string | null; room: string | null; mode: LookMode; hourOverride: number | null }
export const EYE = 1.52;
export const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
/** The floor the tour pulls out: open between the tower and the room. */
export const homeOpen = (p: number) => smooth(p, 2.3, 2.9);
const base = { focus: 95, shift: 0, cut: "", gap: 0, open: null } as const;
const travel = (b: Building) => b.d + 5;

/** A point beside the front of a building, "side" metres along its face. */
function around(b: Building, ahead: number, side: number, y: number): V3 { const [fx, fz] = frontOf(b); return [b.x + fx * ahead + fz * side, y, b.z + fz * ahead - fx * side]; }

function floorShot(b: Building, floor: number, flat: string | null, room: string | null, hour: number, mode: LookMode): Shot {
  const plan = planOf(b, floor), y = floorY(b, floor) + (mode === "walk" ? 0 : drawerRise(b, floor)), t = travel(b), [fx, fz] = frontOf(b), open = { building: b.id, floor };
  if (mode === "walk") {
    const r = plan.rooms.find((q) => q.id === room) ?? plan.rooms.find((q) => (flat ? q.flat === flat : true) && q.key === "living") ?? plan.rooms[0], s = standIn(plan, r), [px, pz] = toWorld(b, s.x, s.z), [lx, lz] = toWorld(b, s.lookX, s.lookZ);
    const far = Math.hypot(lx - px, lz - pz) || 1;
    return { ...base, pos: [px, y + EYE, pz], target: [px + ((lx - px) / far) * 3, y + EYE - 0.42, pz + ((lz - pz) / far) * 3], fov: 68, focus: 16, hour, cut: `walk-${b.id}-${floor}-${r.id}`, walk: true, open };
  }
  const f = plan.flats.find((q) => q.id === flat), g = f?.gross ?? { x: -plan.w / 2, z: -plan.d / 2, w: plan.w, d: plan.d }, [cx, cz] = toWorld(b, ...centre(g)), X = cx + fx * t, Z = cz + fz * t;
  if (mode === "plan") { const size = Math.max(g.d + 8, (g.w + 9) / 1.05); return { ...base, pos: [X, y + size * 4.1, Z], target: [X, y, Z], fov: 13.5, focus: size * 0.8, hour: 12.4, shift: 0.16, cut: "", plan: [-fx, 0, -fz], open }; }
  const size = Math.max(g.w, g.d * 1.15) * (f ? 1.28 : 1.12) + 2, up = f ? 1.12 : 1.02, pos: V3 = [X + fx * size * (f ? 0.66 : 0.78) + fz * size * 0.34, y + size * up + 3, Z + fz * size * (f ? 0.66 : 0.78) - fx * size * 0.34];
  return { ...base, pos, target: [X, y, Z], fov: 34, focus: size * 0.95 + 4, hour, shift: 0.16, open };
}

const tourHour = (hour: number) => Math.min(16.4, Math.max(8.2, hour));
export function tourShots(project: ProjectView | null, hour: number): Shot[] {
  const tower = buildings[0], unit = featuredUnit(project), floor = unit?.floor ?? 7, flat = unit?.code.slice(-1) ?? "A";
  return [
    { ...base, pos: [-60, 13, 97], target: [13, 11, 27], fov: 45, focus: 80, hour, shift: 0 },
    { ...base, pos: [71, 5.4, -28.4], target: [42, 4.4, -30.4], fov: 46, focus: 46, hour, shift: 0 },
    { ...base, pos: [50, 29, 77], target: [0, 17, 0], fov: 38, focus: 44, hour, shift: 0.06, gap: 0 },
    { ...floorShot(tower, floor, null, null, hour, "model"), shift: 0.05 },
    { ...floorShot(tower, floor, flat, `${flat}-living`, tourHour(hour), "walk"), shift: 0 },
    { ...base, pos: [-62, 24, 100], target: [4, 9, 8], fov: 42, focus: 85, hour: 19.1, shift: 0, cut: "evening" },
  ];
}

export function shotFor(s: ViewInput): Shot {
  const hour = currentHour(s.hourOverride);
  if (s.view === "tour") {
    const shots = tourShots(s.project, hour), p = Math.min(shots.length - 1, Math.max(0, s.tour)), i = Math.min(shots.length - 2, Math.floor(p)), a = shots[i], b = shots[i + 1];
    if (a.cut !== b.cut) return p - i < 0.5 ? { ...a, open: homeOpen(p) > 0.001 || i >= 3 ? a.open : null } : b;
    const t = smooth(p - i, 0.16, 0.84), lift = Math.sin(t * Math.PI) * (i === 0 ? 34 : i === 1 ? 26 : 3), pos = mix3(a.pos, b.pos, t);
    pos[1] += lift;
    return { ...b, pos, target: mix3(a.target, b.target, t), fov: mix(a.fov, b.fov, t), focus: mix(a.focus, b.focus, t), hour: mix(a.hour, b.hour, t), shift: mix(a.shift, b.shift, t), cut: "", open: p > 2.3 ? b.open : null };
  }
  if (s.view === "compare") return { ...base, pos: [0, 34, -181], target: [0, 1, -209.5], fov: 34, focus: 30, hour: Math.min(15, Math.max(9.5, hour)), cut: "tray" };
  const b = buildingById(s.building);
  if (b && s.floor !== null) return { ...floorShot(b, s.floor, s.flat, s.room, hour, s.mode), shift: s.mode === "walk" ? 0.12 : 0.16 };
  if (b) { const h = heightOf(b) + 0.5 * (b.storeys - 1), r = Math.max(h * 1.95, b.w * 1.7, b.d * 1.7) + 12; return { ...base, pos: around(b, b.d / 2 + r * 0.8, r * 0.5, h * 0.62 + 10), target: [b.x, h * 0.5, b.z], fov: 34, focus: r * 0.85, hour, shift: 0.16, gap: b.storeys > 1 ? 0.5 : 0 }; }
  if (s.view === "district") return { ...base, pos: [38, 118, 128], target: [2, 0, -6], fov: 38, focus: 125, hour, shift: 0.14 };
  return { ...base, pos: [66, 40, 104], target: [0, 9, 0], fov: 36, focus: 95, hour };
}

/** Buildings that stand between the camera and what it looks at, or where a floor slides out. They sink into the ground. */
export function inTheWay(shot: Shot): Set<string> {
  const out = new Set<string>();
  if (shot.walk || !shot.open) return shot.gap ? between(shot, shot.target, buildings.find((b) => Math.hypot(b.x - shot.target[0], b.z - shot.target[2]) < 0.1)?.id ?? "", 6) : out;
  const b = buildingById(shot.open.building)!, y = floorY(b, shot.open.floor) + drawerRise(b, shot.open.floor), [fx, fz] = frontOf(b), t = travel(b), f = footprint(b, 1.5);
  const slide = { x: Math.min(f.x, f.x + fx * t), z: Math.min(f.z, f.z + fz * t), w: f.w + Math.abs(fx) * t, d: f.d + Math.abs(fz) * t };
  for (const o of buildings) { if (o.id === b.id || heightOf(o) + 3.5 < y) continue; const q = footprint(o); if (q.x < slide.x + slide.w && slide.x < q.x + q.w && q.z < slide.z + slide.d && slide.z < q.z + q.d) out.add(o.id); }
  for (const id of between(shot, shot.target, b.id, 12)) out.add(id);
  return out;
}
function between(shot: Shot, target: V3, self: string, wide: number): Set<string> {
  const out = new Set<string>(), [ax, ay, az] = shot.pos, dx = target[0] - ax, dz = target[2] - az, l2 = dx * dx + dz * dz || 1;
  for (const o of buildings) {
    if (o.id === self) continue;
    const q = footprint(o), r = Math.hypot(q.w, q.d) / 2, near = footprint(o, 5);
    // The camera itself must not end up inside a house or just under its roof
    if (ax > near.x && ax < near.x + near.w && az > near.z && az < near.z + near.d && heightOf(o) + 4 > ay) { out.add(o.id); continue; }
    const t = ((o.x - ax) * dx + (o.z - az) * dz) / l2;
    if (t < -0.15 || t > 1.02) continue;
    const off = Math.hypot(ax + dx * t - o.x, az + dz * t - o.z), k = Math.min(1, Math.max(0, t)), sight = ay + (target[1] - ay) * Math.min(1, k + 0.12);
    // The view widens towards its subject
    if (off < r * 0.7 + wide * (0.4 + k) && heightOf(o) > sight - 2.5 * (1 - k) - 1.5) out.add(o.id);
  }
  return out;
}
export const usesFlats = (b: Building, floor: number) => floorUse(b, floor) === "flats";
