import { describe, expect, it } from "vitest";
import { buildings, footprint, pads, RING, riverZ, RIVER_HALF, streets } from "@/three/city/district";
import { boats, thin, vehicles, vehicleSize, walkers, standers, type Pose, type VehicleKind } from "@/three/sim/movers";
import { vehicleGeometry } from "@/three/build/movers";

type Box = { x: number; z: number; h: number; l: number; w: number };
const corners = (b: Box) => { const s = Math.sin(b.h), c = Math.cos(b.h); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, e]) => [b.x + (s * a * b.l) / 2 + (c * e * b.w) / 2, b.z + (c * a * b.l) / 2 - (s * e * b.w) / 2]); };
/** Separating-axis test for two turned rectangles. */
function touch(a: Box, b: Box) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > (a.l + b.l + a.w + b.w) / 2) return false;
  const A = corners(a), B = corners(b);
  for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) { const ax = Math.sin(h), az = Math.cos(h); const p = (q: number[][]) => q.map((v) => v[0] * ax + v[1] * az); const pa = p(A), pb = p(B); if (Math.max(...pa) < Math.min(...pb) || Math.max(...pb) < Math.min(...pa)) return false; }
  return true;
}
const pose = (): Pose => ({ x: 0, z: 0, heading: 0, speed: 0 });
const at = (t: number) => vehicles.map((v): Box => { const p = v.route.at(t + v.phase, pose()); return { x: p.x, z: p.z, h: p.heading, ...vehicleSize[v.kind] }; });

describe("traffic", () => {
  it("is drawn no larger than the size used to keep it apart", () => {
    for (const kind of Object.keys(vehicleSize) as VehicleKind[]) { const g = vehicleGeometry(kind); g.computeBoundingBox(); const b = g.boundingBox!, s = vehicleSize[kind]; expect(Math.max(b.max.x, -b.min.x), kind).toBeLessThan(s.w / 2 + 0.06); expect(Math.max(b.max.z, -b.min.z), kind).toBeLessThan(s.l / 2 + 0.1); }
  });
  it(`keeps a visible gap over ten minutes, at junctions too (${vehicles.length} vehicles)`, () => {
    const hits = new Set<string>();
    for (let t = 0; t < 600; t += 0.25) { const now = at(t).map((b) => ({ ...b, l: b.l + 0.3, w: b.w + 0.3 })); for (let i = 0; i < now.length; i++) for (let j = i + 1; j < now.length; j++) if (touch(now[i], now[j])) hits.add(`${vehicles[i].kind} and ${vehicles[j].kind} at ${now[i].x.toFixed(0)},${now[i].z.toFixed(0)}`); }
    expect([...hits].slice(0, 12)).toEqual([]);
  });
  it("stays on the road and drives on the left", () => {
    const off: string[] = [];
    for (let t = 0; t < 200; t += 1) for (const [i, b] of at(t).entries()) {
      for (const [x, z] of corners(b)) { const inPad = pads.some((p) => x > p.x + 0.9 && x < p.x + p.w - 0.9 && z > p.z + 0.9 && z < p.z + p.d - 0.9); if (inPad || x < RING.x - 0.1 || x > RING.x + RING.w + 0.1 || z < RING.z - 0.1 || z > RING.z + RING.d + 0.1) off.push(`${vehicles[i].kind} ${x.toFixed(1)},${z.toFixed(1)}`); }
      for (const s of streets) { const along = s.axis === "x" ? b.x : b.z, across = s.axis === "x" ? b.z - s.at : b.x - s.at; if (along < s.from + 22 || along > s.to - 22 || Math.abs(across) > s.half) continue; const straight = s.axis === "x" ? Math.abs(Math.sin(b.h)) > 0.999 : Math.abs(Math.cos(b.h)) > 0.999; if (!straight) continue; const dir = s.axis === "x" ? Math.sin(b.h) : Math.cos(b.h); if ((s.axis === "x" ? -dir : dir) * across <= 0) off.push(`${vehicles[i].kind} on the right of ${s.name}`); }
    }
    expect(off.slice(0, 8)).toEqual([]);
  });
  it("slows for corners", () => { const s = vehicles.filter((v) => !v.slow).flatMap((v) => Array.from({ length: 60 }, (_, t) => v.route.at(t, pose()).speed)); expect(Math.min(...s)).toBeLessThan(3.4); expect(Math.max(...s)).toBeGreaterThan(5.5); });
  it("keeps cars and people apart, and people out of walls", () => {
    const bad: string[] = [];
    for (let t = 0; t < 300; t += 2) {
      const cars = at(t), folk = walkers.map((w) => w.route.at(t + w.phase, pose()));
      for (const p of [...folk.map((f) => ({ ...f })), ...standers.filter((s) => s.place !== "roof").map((s) => ({ x: s.x, z: s.z }))]) {
        for (const c of cars) if (touch(c, { x: p.x, z: p.z, h: 0, l: 0.4, w: 0.4 })) bad.push(`person hit at ${p.x.toFixed(0)},${p.z.toFixed(0)}`);
        for (const b of buildings) { const f = footprint(b); if (p.x > f.x && p.x < f.x + f.w && p.z > f.z && p.z < f.z + f.d) bad.push(`person in ${b.id}`); }
      }
    }
    expect([...new Set(bad)].slice(0, 8)).toEqual([]);
  });
  it("repeats exactly and thins out for phones", () => { expect(at(123.4)).toEqual(at(123.4)); expect(thin(vehicles, 0.5).length).toBeLessThanOrEqual(Math.ceil(vehicles.length / 2)); });
});
describe("river", () => {
  it("keeps boats on the water and apart", () => {
    const bad: string[] = [];
    for (let t = 0; t < 600; t += 2) { const b = boats.map((v): Box => { const p = v.route.at(t + v.phase, pose()); return { x: p.x, z: p.z, h: p.heading, ...(v.kind === "launch" ? { l: 15, w: 4 } : { l: 7.5, w: 1.6 }) }; }); for (const [i, a] of b.entries()) { if (Math.abs(a.z - riverZ(a.x)) > RIVER_HALF - 1.5) bad.push("aground"); for (const c of b.slice(i + 1)) if (touch(a, c)) bad.push(`boats touch at ${a.x.toFixed(0)}`); } }
    expect([...new Set(bad)]).toEqual([]);
  });
});
