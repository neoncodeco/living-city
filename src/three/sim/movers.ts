import { GHAT, PAD_RADIUS, pads, RING, riverZ, RIVER_HALF, streets, buildings, footprint, toWorld, floorUse, floorY } from "../city/district";
import { seeded } from "../world/registry";
import { Route, ring, shuttle, type Pose } from "./paths";

export type VehicleKind = "car" | "bus" | "cng" | "rickshaw" | "van";
export const vehicleSize: Record<VehicleKind, { l: number; w: number }> = { car: { l: 4.1, w: 1.72 }, bus: { l: 8.4, w: 2.3 }, cng: { l: 2.7, w: 1.3 }, rickshaw: { l: 2.5, w: 1.04 }, van: { l: 4.4, w: 1.8 } };
export interface Vehicle { kind: VehicleKind; route: Route; phase: number; tint: number; slow: boolean }

/** Zebra crossings: one near the middle of each block side on the main streets. */
export const crossings = [
  { x: -44, z: -30, axis: "z" as const }, { x: 0, z: -30, axis: "z" as const }, { x: 46, z: -30, axis: "z" as const }, { x: 0, z: 41, axis: "z" as const }, { x: -33, z: 4, axis: "x" as const }, { x: 33, z: 18, axis: "x" as const },
];
const nearCrossing = (x: number, z: number) => crossings.some((c) => (c.axis === "z" ? Math.abs(x - c.x) < 4 && Math.abs(z - c.z) < 6 : Math.abs(z - c.z) < 4 && Math.abs(x - c.x) < 6));
const pace = (top: number, bend: number, cross: number) => (x: number, z: number, turn: number) => (turn > 0.02 ? bend : nearCrossing(x, z) ? cross : top);

/** Seconds between two movers, so they keep apart even where the pace is slowest. */
const gapFor = (a: VehicleKind, b: VehicleKind, slowest: number) => ((vehicleSize[a].l + vehicleSize[b].l) / 2 + 1.4) / slowest;

function fill(route: Route, order: VehicleKind[], slowest: number, slack: number, rnd: () => number, slow = false): Vehicle[] {
  const out: Vehicle[] = [];
  let t = 0, i = 0;
  for (; i < 200; i++) {
    const kind = order[i % order.length], next = order[(i + 1) % order.length];
    // The last one must also clear the first.
    if (t + gapFor(kind, order[0], slowest) > route.period) break;
    out.push({ kind, route, phase: t, tint: Math.floor(rnd() * 8), slow });
    t += gapFor(kind, next, slowest) + rnd() * slack;
  }
  return out;
}

export const vehicles: Vehicle[] = (() => {
  const rnd = seeded(41), out: Vehicle[] = [];
  const orders: VehicleKind[][] = [["car", "cng", "van", "cng"], ["bus", "car", "cng", "car"], ["cng", "car", "car", "cng"], ["car", "cng", "cng"], ["car", "van", "car", "cng"], ["cng", "car", "bus", "car", "cng"]];
  pads.forEach((p, i) => {
    const busy = orders[i].includes("bus");
    // Motor lane towards the middle of the street; rickshaws keep to the kerb where no bus runs.
    out.push(...fill(new Route(ring(p, busy ? 2.1 : 2.95, PAD_RADIUS + (busy ? 5.3 : 2.95)), pace(6.4, 2.7, 3)), orders[i], 2.7, 5, rnd));
    if (!busy) out.push(...fill(new Route(ring(p, 0.88, PAD_RADIUS + 0.88), pace(2.7, 1.7, 2)), ["rickshaw"], 1.7, 6, rnd, true));
  });
  out.push(...fill(new Route(ring(RING, -2.15, 4.5, false), pace(7, 2.4, 3.2)), ["car", "cng", "van", "cng", "car", "cng"], 2.4, 5, rnd));
  return out;
})();
/** Phones show every second mover. Spacing only grows, so nothing can touch. */
export const thin = <T,>(list: readonly T[], keep: number) => list.filter((_, i) => (i * keep) % 1 < keep - 1e-9 || keep >= 1);

export interface Walker { route: Route; phase: number; look: number; y: (x: number, z: number) => number; pace: number }
export const GROUND = 0.15;
const ghatTop = riverZ(0) - RIVER_HALF;
/** Height of the river steps: pavement, then thirteen steps down to the water. */
export const ghatY = (z: number) => (z < ghatTop - 0.4 ? GROUND : GROUND - 0.2 * Math.min(13, Math.max(0, Math.ceil((z - ghatTop + 0.4) / 0.42))));
export const walkers: Walker[] = (() => {
  const rnd = seeded(97), out: Walker[] = [];
  const flat = (_x: number, _z: number) => GROUND;
  const people = (route: Route, slowest: number, slack: number, y = flat) => { let t = rnd() * 2; while (t + 1.3 / slowest < route.period) { out.push({ route, phase: t, look: Math.floor(rnd() * 16), y, pace: slowest }); t += 1.2 / slowest + rnd() * slack; } };
  for (const p of pads) {
    people(new Route(ring(p, -0.62, PAD_RADIUS - 0.62, true), () => 1.25), 1.25, 26);
    people(new Route(ring(p, -1.3, PAD_RADIUS - 1.3, false), () => 1.05), 1.05, 30);
  }
  people(new Route(ring(RING, 0.7, 4, false), () => 1.2), 1.2, 22);
  people(new Route(ring(RING, 1.5, 4, true), () => 1.02), 1.02, 26);
  const down = (x: number): [number, number][] => Array.from({ length: 24 }, (_, i) => [x, ghatTop - 6 + i * 0.47]);
  for (const x of [-6.6, 1.2, 7.6]) people(new Route(shuttle(down(GHAT.x + x), 0.55), () => 0.62), 0.62, 34, (_x, z) => ghatY(z));
  return out;
})();
/** "look" picks clothes. The pose says what someone who stays put is doing. */
export type PoseKind = "stand" | "sit" | "phone" | "hold";
export interface Stander { x: number; y: number; z: number; heading: number; look: number; pose: PoseKind; place: "shop" | "roof" | "ghat" | "yard" }
export const standers: Stander[] = (() => {
  const rnd = seeded(12), out: Stander[] = [];
  for (const b of buildings) {
    const front = floorUse(b, 0) === "shops" || b.kind === "shed";
    if (front) for (let i = 0; i < 4; i++) if (rnd() > 0.3) { const [x, z] = toWorld(b, -b.w / 2 + 1.6 + (i * (b.w - 3.2)) / 3 + rnd() * 0.8, b.d / 2 + 0.42 + rnd() * 0.25); out.push({ x, z, y: GROUND, heading: (b.turn * Math.PI) / 2 + Math.PI + (rnd() - 0.5) * 1.4, look: Math.floor(rnd() * 16), pose: (["hold", "stand", "phone"] as const)[out.length % 3], place: "shop" }); }
    if (["walkup", "apartment", "brickhouse", "shophouse", "oldhouse"].includes(b.kind) && rnd() > 0.55) { const [x, z] = toWorld(b, (rnd() - 0.5) * (b.w - 5), b.d / 2 - 1); out.push({ x, z, y: floorY(b, b.storeys) + 0.05, heading: (b.turn * Math.PI) / 2 + (rnd() - 0.5), look: Math.floor(rnd() * 16), pose: out.length % 2 ? "phone" : "hold", place: "roof" }); }
    if (b.kind === "school") for (let i = 0; i < 14; i++) { const [x, z] = toWorld(b, -13 + rnd() * 26, b.d / 2 + 2 + rnd() * 5); if (!out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.9)) out.push({ x, z, y: GROUND, heading: rnd() * 6.3, look: 3, pose: "stand", place: "yard" }); }
  }
  // A few groups at the river: sitting on the steps, talking, looking at the water
  const river: [number, number, number, PoseKind][] = [[-10.4, 1.05, 0.1, "sit"], [-9.6, 1.05, -0.3, "sit"], [-3.4, 1.9, 0.2, "sit"], [-2.3, -2.4, 1.4, "stand"], [-1.5, -2.2, -1.6, "hold"], [4.3, 1.05, -0.1, "sit"], [4.9, 3.15, 0.3, "phone"], [10.5, 1.9, -0.4, "sit"], [9.9, -3.1, 0.2, "stand"]];
  river.forEach(([x, z, heading, pose], i) => out.push({ x, z: ghatTop + z, y: ghatY(ghatTop + z), heading, look: (i * 5 + 3) % 16, pose, place: "ghat" }));
  return out;
})();

export interface Boat { kind: "nouka" | "launch"; route: Route; phase: number }
export const boats: Boat[] = (() => {
  const mid: [number, number][] = [];
  for (let x = -118; x <= 118; x += 1) mid.push([x, riverZ(x)]);
  const slow = new Route(shuttle(mid, 8.6), () => 1.15), quick = new Route(shuttle(mid.slice(10, -10), 3.4), (_x, _z, turn) => (turn > 0.02 ? 1 : 2.6));
  const out: Boat[] = [0.05, 0.2, 0.31, 0.46, 0.6, 0.72, 0.88].map((f) => ({ kind: "nouka", route: slow, phase: f * slow.period }));
  out.push({ kind: "launch", route: quick, phase: 0.58 * quick.period });
  return out;
})();
export const streetEdges = streets;
export { footprint };
export type { Pose };
