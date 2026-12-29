import type { FloorPlan, Rect } from "./types";

/** One home on its own, moved so that it sits around the origin. Used for the tray and for drawn plans. */
export function extractFlat(p: FloorPlan, id: string): FloorPlan {
  const f = p.flats.find((x) => x.id === id)!, g = f.gross, dx = g.x + g.w / 2, dz = g.z + g.d / 2, own = new Set(f.rooms);
  const move = <T extends { x: number; z: number }>(o: T): T => ({ ...o, x: o.x - dx, z: o.z - dz });
  return {
    w: g.w, d: g.d, rooms: p.rooms.filter((r) => own.has(r.id)).map(move), doors: p.doors.filter((d) => own.has(d.a) || own.has(d.b)).map((d) => ({ ...move(d), a: own.has(d.a) ? d.a : "out", b: own.has(d.b) ? d.b : "out" })).map((d) => (d.a === "out" ? { ...d, a: d.b, b: "out" } : d)),
    windows: p.windows.filter((v) => own.has(v.room)).map(move), items: p.items.filter((i) => own.has(i.room)).map(move), flats: [{ ...f, gross: { x: -g.w / 2, z: -g.d / 2, w: g.w, d: g.d }, notch: f.notch && (move(f.notch) as Rect) }],
  };
}
