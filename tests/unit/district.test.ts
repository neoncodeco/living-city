import { describe, expect, it } from "vitest";
import { buildings, floorUse, footprint, kindNames, LAND, pads, planOf, riverZ, RIVER_HALF, RING, streets } from "@/three/city/district";
import { demoProject } from "@/db/demo-data";
import { flatSize, overlap } from "@/three/plan/geometry";
import { checkPlan } from "./check-plan";

describe("district", () => {
  it("has a varied stock of buildings", () => {
    expect(buildings.length).toBeGreaterThan(64);
    expect(new Set(buildings.map((b) => b.kind)).size).toBeGreaterThanOrEqual(12);
    expect(Math.max(...buildings.map((b) => b.storeys))).toBeGreaterThanOrEqual(12);
    expect(new Set(buildings.map((b) => b.name)).size).toBe(buildings.length);
    expect(Object.keys(kindNames).length).toBeGreaterThanOrEqual(10);
  });
  it("keeps buildings off each other, the streets, the pavements and the river", () => {
    const bad: string[] = [];
    for (const [i, a] of buildings.entries()) {
      const f = footprint(a);
      for (const b of buildings.slice(i + 1)) if (overlap(f, footprint(b), 0.9)) bad.push(`${a.id} ${a.kind} touches ${b.id} ${b.kind}`);
      for (const s of streets) { const r = s.axis === "x" ? { x: s.from, z: s.at - s.half, w: s.to - s.from, d: 2 * s.half } : { x: s.at - s.half, z: s.from, w: 2 * s.half, d: s.to - s.from }; if (overlap(f, r, 2.2)) bad.push(`${a.id} ${a.kind} is on ${s.name}`); }
      for (let x = f.x; x <= f.x + f.w; x += 2) if (f.z < riverZ(x) + RIVER_HALF + 1.5 && f.z + f.d > riverZ(x) - RIVER_HALF - 1.5) bad.push(`${a.id} is in the river`);
      if (Math.abs(f.x) > LAND.x || Math.abs(f.x + f.w) > LAND.x || f.z < LAND.z0 || f.z + f.d > LAND.z1) bad.push(`${a.id} ${a.kind} leaves the land`);
    }
    expect(bad).toEqual([]);
    expect(pads).toHaveLength(6);
    expect(RING.w).toBeGreaterThan(150);
  });
  it("opens every floor of every building with a sound plan", () => {
    const bad: string[] = [];
    for (const b of buildings) for (let f = 0; f < b.storeys; f++) {
      try { for (const e of checkPlan(planOf(b, f))) bad.push(`${b.kind} ${b.id} floor ${f} (${floorUse(b, f)}): ${e}`); } catch (e) { bad.push(`${b.kind} ${b.id} floor ${f}: ${(e as Error).message}`); }
    }
    expect(bad.slice(0, 20)).toEqual([]);
  });
  it("draws the Nodirpar flats at their advertised size", () => {
    const p = planOf(buildings[0], 7);
    for (const u of demoProject.units.filter((q) => q.floor === 7)) { const { gross } = flatSize(p, u.code.slice(-1)); expect(Math.abs(gross / u.sizeSqft - 1), `${u.code} ${gross}`).toBeLessThan(0.02); expect(p.rooms.filter((r) => r.flat === u.code.slice(-1) && r.key === "bed")).toHaveLength(u.beds); expect(p.rooms.filter((r) => r.flat === u.code.slice(-1) && r.key === "bath")).toHaveLength(u.baths); }
  });
  it("shows at least five different homes", () => expect(new Set(buildings.filter((b) => b.kind !== "nodirpar").flatMap((b) => Array.from({ length: b.storeys }, (_, f) => planOf(b, f).flats.map((x) => x.template)).flat())).size).toBeGreaterThanOrEqual(5));
  it("gives every building its own name in both languages", () => {
    expect(new Set(buildings.map((b) => b.name)).size).toBe(buildings.length);
    expect(new Set(buildings.map((b) => b.nameBn)).size).toBe(buildings.length);
    for (const b of buildings) expect(b.nameBn).not.toMatch(/[A-Za-z0-9]/);
  });
});
