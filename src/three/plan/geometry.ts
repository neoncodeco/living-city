import { EPS, INNER_WALL, OUTER_WALL, type Door, type FloorPlan, type Rect, type Room, type Side, type Win } from "./types";

export const overlap = (a: Rect, b: Rect, gap = 0) => a.x < b.x + b.w + gap - EPS && b.x < a.x + a.w + gap - EPS && a.z < b.z + b.d + gap - EPS && b.z < a.z + a.d + gap - EPS;
export const inside = (a: Rect, b: Rect, slack = 1e-3) => a.x >= b.x - slack && a.z >= b.z - slack && a.x + a.w <= b.x + b.w + slack && a.z + a.d <= b.z + b.d + slack;
export const area = (r: Rect) => r.w * r.d;
export const centre = (r: Rect): [number, number] => [r.x + r.w / 2, r.z + r.d / 2];
/** Item rectangles are stored by centre; this gives the corner form. */
export const box = (i: Rect): Rect => ({ x: i.x - i.w / 2, z: i.z - i.d / 2, w: i.w, d: i.d });

export interface Edge { axis: "x" | "z"; line: number; from: number; to: number }
/** The straight piece of wall that two rooms share. */
export function sharedEdge(a: Rect, b: Rect): Edge | null {
  const near = (p: number, q: number) => Math.abs(p - q) < 1e-3;
  const x0 = Math.max(a.x, b.x), x1 = Math.min(a.x + a.w, b.x + b.w), z0 = Math.max(a.z, b.z), z1 = Math.min(a.z + a.d, b.z + b.d);
  if (x1 - x0 > 0.05) for (const l of [a.z, a.z + a.d]) if (near(l, b.z) || near(l, b.z + b.d)) return { axis: "x", line: l, from: x0, to: x1 };
  if (z1 - z0 > 0.05) for (const l of [a.x, a.x + a.w]) if (near(l, b.x) || near(l, b.x + b.w)) return { axis: "z", line: l, from: z0, to: z1 };
  return null;
}
export const sides: Side[] = ["s", "n", "e", "w"];
export function sideEdge(r: Rect, s: Side): Edge {
  if (s === "n") return { axis: "x", line: r.z, from: r.x, to: r.x + r.w };
  if (s === "s") return { axis: "x", line: r.z + r.d, from: r.x, to: r.x + r.w };
  if (s === "w") return { axis: "z", line: r.x, from: r.z, to: r.z + r.d };
  return { axis: "z", line: r.x + r.w, from: r.z, to: r.z + r.d };
}
export const outward: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

const onOutline = (p: { w: number; d: number }, e: Edge) => Math.abs(Math.abs(e.line) - (e.axis === "x" ? p.d : p.w) / 2) < 1e-3;
export const wallThickness = (p: { w: number; d: number }, e: Edge) => (onOutline(p, e) ? OUTER_WALL : INNER_WALL);

/** Floor you can stand on: the room without its share of the walls. */
export function clearRect(p: { w: number; d: number }, r: Room): Rect {
  const cut = (s: Side) => (r.key === "veranda" ? 0.06 : onOutline(p, sideEdge(r, s)) ? OUTER_WALL : INNER_WALL / 2);
  const x = r.x + cut("w"), z = r.z + cut("n");
  return { x, z, w: r.x + r.w - cut("e") - x, d: r.z + r.d - cut("s") - z };
}

export interface WallPiece extends Edge { t: number; outer: boolean }
export interface Opening { from: number; to: number; sill: number; head: number; door?: Door; win?: Win }
/** Walls with shared pieces drawn once. Verandas have rails, not walls. */
export function wallsOf(p: FloorPlan): { wall: WallPiece; openings: Opening[] }[] {
  const lines = new Map<string, { axis: "x" | "z"; line: number; spans: [number, number][] }>();
  for (const r of p.rooms) {
    if (r.key === "veranda") continue;
    for (const s of sides) {
      const e = sideEdge(r, s), key = `${e.axis}${Math.round(e.line * 1000)}`;
      if (!lines.has(key)) lines.set(key, { axis: e.axis, line: e.line, spans: [] });
      lines.get(key)!.spans.push([e.from, e.to]);
    }
  }
  const out: { wall: WallPiece; openings: Opening[] }[] = [];
  for (const { axis, line, spans } of lines.values()) {
    spans.sort((a, b) => a[0] - b[0]);
    const joined: [number, number][] = [];
    for (const s of spans) {
      const last = joined.at(-1);
      if (last && s[0] <= last[1] + 1e-3) last[1] = Math.max(last[1], s[1]); else joined.push([...s]);
    }
    for (const [from, to] of joined) {
      const edge: Edge = { axis, line, from, to }, outer = onOutline(p, edge);
      const along = (o: { x: number; z: number; axis: "x" | "z" }) => o.axis === axis && Math.abs((axis === "x" ? o.z : o.x) - line) < 1e-3;
      const pos = (o: { x: number; z: number }) => (axis === "x" ? o.x : o.z);
      const holds = (o: { x: number; z: number; axis: "x" | "z"; w: number }) => along(o) && pos(o) > from && pos(o) < to;
      const openings: Opening[] = [
        ...p.doors.filter(holds).map((d) => ({ from: pos(d) - d.w / 2, to: pos(d) + d.w / 2, sill: 0, head: d.shutter ? 2.6 : d.open ? 2.4 : 2.1, door: d })),
        ...p.windows.filter(holds).map((v) => ({ from: pos(v) - v.w / 2, to: pos(v) + v.w / 2, sill: v.sill, head: v.sill + v.h, win: v })),
      ].sort((a, b) => a.from - b.from);
      out.push({ wall: { ...edge, t: outer ? OUTER_WALL : INNER_WALL, outer }, openings });
    }
  }
  return out;
}

/** Space that must stay empty so a door can open and people can pass. */
export function doorZone(d: Door, room: Room): Rect {
  const deep = d.shutter ? 1 : d.open ? 0.75 : d.into === room.id ? d.w + 0.02 : 0.7;
  const w = d.w + 0.06;
  if (d.axis === "x") { const inwards = room.z + room.d / 2 > d.z; return { x: d.x - w / 2, z: inwards ? d.z : d.z - deep, w, d: deep }; }
  const inwards = room.x + room.w / 2 > d.x;
  return { x: inwards ? d.x : d.x - deep, z: d.z - w / 2, w: deep, d: w };
}

const FT = 3.280839895;
export const sqft = (m2: number) => m2 * FT * FT;
/** 3.35 m becomes 11'0". */
export function feet(m: number): string {
  const total = Math.round(m * FT * 12);
  return `${Math.floor(total / 12)}'${total % 12}"`;
}
export function roomSize(p: FloorPlan, r: Room) {
  const c = clearRect(p, r);
  const [long, short] = c.w >= c.d ? [c.w, c.d] : [c.d, c.w];
  return { long, short, text: `${feet(long)} x ${feet(short)}`, area: Math.round(sqft(area(c))) };
}
export function flatSize(p: FloorPlan, flatId: string) {
  const f = p.flats.find((x) => x.id === flatId)!;
  const own = p.rooms.filter((r) => r.flat === flatId);
  const verandas = own.filter((r) => r.key === "veranda").reduce((s, r) => s + area(r), 0);
  const gross = area(f.gross) - (f.notch ? area(f.notch) : 0) + verandas;
  const rooms = own.reduce((s, r) => s + area(clearRect(p, r)), 0);
  return { gross: Math.round(sqft(gross)), rooms: Math.round(sqft(rooms)) };
}
