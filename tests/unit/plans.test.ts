import { describe, expect, it } from "vitest";
import { makeFloor, type FloorSpec } from "@/three/plan/floors";
import { area, box, clearRect, doorZone, feet, flatSize, inside, overlap, sqft, wallsOf } from "@/three/plan/geometry";
import { templates } from "@/three/plan/templates";
import type { FloorPlan } from "@/three/plan/types";
import { checkPlan } from "./check-plan";

const specs: [string, FloorSpec][] = [];
for (const t of Object.values(templates)) for (const perFloor of [1, 2, 4] as const) {
  for (let w = 5; w <= 17; w += 0.8) for (let d = 6.2; d <= 18; d += 0.9) if (t.fits(w, d) && !(perFloor === 4 && t.needs.includes("back")))
    specs.push([`${t.name} ${w.toFixed(1)}x${d.toFixed(1)} x${perFloor}`, { use: "flats", perFloor, template: t.name, w: perFloor === 1 ? w + 3 : 2 * w + 3, d: perFloor === 4 ? 2 * d : d }]);
}

describe("home plans", () => {
  it(`are valid at every size they claim to fit (${specs.length} plans)`, () => {
    const bad = specs.flatMap(([name, s]) => { try { return checkPlan(makeFloor(s)).map((e) => `${name}: ${e}`); } catch (e) { return [`${name}: ${(e as Error).message}`]; } });
    expect(bad.slice(0, 25)).toEqual([]);
  });
  it("has at least five different homes", () => expect(Object.keys(templates).length).toBeGreaterThanOrEqual(5));
  it("adds rooms, walls and verandas up to the flat size", () => {
    for (const [name, s] of specs) {
      const p = makeFloor(s);
      for (const f of p.flats) {
        const { gross, rooms } = flatSize(p, f.id);
        expect(rooms / gross, name).toBeGreaterThan(0.82);
        expect(rooms / gross, name).toBeLessThan(0.97);
        const partition = p.rooms.filter((r) => r.flat === f.id && r.key !== "veranda").reduce((a, r) => a + area(r), 0);
        expect(partition, name).toBeCloseTo(area(f.gross), 1);
      }
    }
  });
});

describe("other floors", () => {
  const uses: FloorSpec["use"][] = ["shops", "office", "parking", "prayer", "school", "workshop", "bare"];
  it.each(uses)("%s is valid at several sizes", (use) => {
    for (const [w, d, perFloor] of [[14, 10, 1], [19, 11, 2], [22, 13, 2], [26, 12, 2]] as const) expect(checkPlan(makeFloor({ use, w, d, perFloor })), `${w}x${d}`).toEqual([]);
  });
});

describe("measures", () => {
  it("writes feet and inches", () => { expect(feet(3.3528)).toBe("11'0\""); expect(feet(2.9)).toBe("9'6\""); expect(Math.round(sqft(10))).toBe(108); });
  it("keeps walls inside the outline", () => {
    const p: FloorPlan = makeFloor(specs[0][1]);
    expect(wallsOf(p).length).toBeGreaterThan(8);
    for (const i of p.items) expect(inside(box(i), clearRect(p, p.rooms.find((r) => r.id === i.room)!))).toBe(true);
    for (const d of p.doors) for (const id of [d.a, d.b]) { const r = p.rooms.find((q) => q.id === id); if (r) for (const i of p.items.filter((q) => q.room === id)) expect(overlap(box(i), doorZone(d, r))).toBe(false); }
  });
});
