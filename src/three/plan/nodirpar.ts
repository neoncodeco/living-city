import { addFlat, Drawer } from "./floors";
import { furnish } from "./furnish";
import type { Template, TRoom } from "./templates";
import type { FloorPlan, RoomKey } from "./types";

/** The demo tower's own drawing: four flats around a stair and lift, two of each type. */
const SPLIT = 1.2, CORE_W = 3.2, CORE_D = 2.4;
const s = (id: string, key: RoomKey, x0: number, z0: number, x1: number, z1: number, n?: number): TRoom => ({ id, key, n, x: x0, z: z0, w: x1 - x0, d: z1 - z0 });
const common = [s("entry", "hall", 0, 2.4, 3.2, 3.6), s("kitchen", "kitchen", 3.2, 0, 6.2, 3.6), s("living", "living", 0, 3.6, 6.2, 10)];
const doors: Template["doors"] = [{ a: "entry", b: "living", at: "mid", open: true }, { a: "living", b: "kitchen", at: "start" }, { a: "living", b: "hall", at: "mid", open: true }, { a: "hall", b: "bath1", at: "start" }, { a: "hall", b: "bed1", at: "end" }, { a: "hall", b: "bed2", at: "end" }, { a: "bed1", b: "store", at: "end" }];
export const nodirparFlats: Record<"A" | "B", Template & { w: number }> = {
  A: {
    w: 15.2, entry: "entry", verandas: [{ room: "living", side: "front" }],
    rooms: [...common, s("bath1", "bath", 6.2, 0, 8.2, 3.6), s("bath2", "bath", 8.2, 0, 10.2, 3.6), s("bed1", "bed", 10.2, 0, 15.2, 3.6, 1), s("hall", "hall", 6.2, 3.6, 11.9, 4.8), s("store", "store", 11.9, 3.6, 15.2, 4.8), s("bed3", "bed", 6.2, 4.8, 10.7, 10, 3), s("bed2", "bed", 10.7, 4.8, 15.2, 10, 2)],
    doors: [...doors, { a: "hall", b: "bed3", at: "start" }, { a: "bed1", b: "bath2", at: "end" }],
  },
  B: {
    w: 12.8, entry: "entry", verandas: [{ room: "living", side: "front" }],
    rooms: [...common, s("bath1", "bath", 6.2, 0, 8, 3.6), s("bed1", "bed", 8, 0, 12.8, 3.6, 1), s("hall", "hall", 6.2, 3.6, 9.9, 4.8), s("store", "store", 9.9, 3.6, 12.8, 4.8), s("bath2", "bath", 6.2, 4.8, 8.4, 7.2), s("study", "study", 6.2, 7.2, 8.4, 10), s("bed2", "bed", 8.4, 4.8, 12.8, 10, 2)],
    doors: [...doors, { a: "hall", b: "bath2", at: "start" }, { a: "living", b: "study", at: "end" }],
  },
};
export const nodirparLayout = { A: "A", B: "B", C: "A", D: "B" } as const;

export function nodirparFloor(floor: number): FloorPlan {
  const p: FloorPlan = { w: 28, d: 20, rooms: [], doors: [], windows: [], items: [], flats: [] };
  const dr = new Drawer(p, []);
  const x0 = SPLIT - CORE_W, x1 = SPLIT + CORE_W;
  dr.room("lobby", "lobby", x0, 0.9, x1, CORE_D);
  dr.room("lobby2", "lobby", x0, -CORE_D, x1, -0.9);
  dr.room("stair", "stair", x0, -0.9, 2, 0.9);
  dr.room("link", "lobby", 2, -0.9, 3.2, 0.9);
  dr.room("lift", "duct", 3.2, -0.9, x1, 0.9);
  dr.door("lobby", "link", { open: true });
  dr.door("lobby2", "link", { open: true });
  dr.door("link", "stair", { open: true });
  dr.door("link", "lift", { at: "mid", w: 0.9 });
  for (const [id, sx, sz] of [["A", -1, 1], ["B", 1, 1], ["C", -1, -1], ["D", 1, -1]] as const) {
    const t = nodirparFlats[nodirparLayout[id]];
    addFlat(dr, id, `${floor}${id}`, { name: `nodirpar${nodirparLayout[id]}` }, t, t.w, 10, SPLIT, 0, sx, sz, [], { w: 5.2, out: 1.7 });
    const flat = p.flats.at(-1)!;
    flat.notch = { x: sx > 0 ? SPLIT : SPLIT - CORE_W, z: sz > 0 ? 0 : -CORE_D, w: CORE_W, d: CORE_D };
    p.doors.push({ a: sz > 0 ? "lobby" : "lobby2", b: `${id}-entry`, axis: "x", x: SPLIT + sx * 0.75, z: sz * CORE_D, w: 1, open: false, into: `${id}-entry`, hinge: 1 });
  }
  dr.windows();
  return furnish(p);
}
