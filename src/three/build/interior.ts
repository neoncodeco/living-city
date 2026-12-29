import { clearRect, wallsOf, type Opening } from "../plan/geometry";
import type { FloorPlan, Item, Room, RoomKey } from "../plan/types";
import { Bin, K } from "./bin";

export type CutMode = "model" | "full" | "plan";
export const CUT_HEIGHT = 1.15;
const POCHE = "#3a3937";
const floorLook: Record<RoomKey, [string, number]> = {
  living: ["#cfc6b4", K.tile], dining: ["#cfc6b4", K.tile], hall: ["#c6bda9", K.tile], bed: ["#b98f68", K.wood], study: ["#b98f68", K.wood], kitchen: ["#c3c9c0", K.mosaic], bath: ["#93aeb0", K.mosaic], veranda: ["#a9674f", K.mosaic], store: ["#bab4a6", K.mosaic],
  lobby: ["#b3aea3", K.mosaic], stair: ["#a39e93", K.concrete], duct: ["#6f6c66", K.concrete], shop: ["#c9c3b4", K.tile], godown: ["#9d978a", K.concrete], office: ["#7c8a8c", K.carpet], meeting: ["#6d7b82", K.carpet], toilet: ["#a3b4b2", K.mosaic], pantry: ["#c3c9c0", K.mosaic],
  parking: ["#938e84", K.concrete], guard: ["#b3aea3", K.mosaic], prayer: ["#d5d2c4", K.tile], ablution: ["#9db5b2", K.mosaic], class: ["#b6ad9b", K.mosaic], corridor: ["#b3aa98", K.mosaic], workshop: ["#8d887d", K.concrete], bare: ["#97928a", K.concrete],
};
const paints = ["#e9e4d6", "#dfe4d8", "#e8dccd", "#dde3e4"];
const fabrics = ["#4a6a73", "#8c4a3c", "#6d7a4b", "#7b5a79", "#a9803f", "#46587a"];
const has = (keys: RoomKey[]) => (r: Room) => keys.includes(r.key);
export const fanRooms = has(["living", "dining", "bed", "study", "shop", "class", "office", "prayer", "guard"]);

export interface Interior { solid: Bin; pane: Bin; grille: Bin; fans: [number, number][] }

/** Draws one floor from its plan. "model" cuts the walls low, "plan" adds door swings, "full" is for walking inside. */
export function buildInterior(p: FloorPlan, mode: CutMode, look: { x: number; z: number; turn: number; wall: string; brick: boolean; height: number; seed: number }): Interior {
  const S = new Bin(), P = new Bin(true), R = new Bin(true);
  for (const b of [S, P, R]) b.place(look.x, look.z, look.turn);
  const H = mode === "full" ? look.height : CUT_HEIGHT, outside = look.wall, outKind = look.brick ? K.brick : K.plaster;
  const paint = (r?: Room) => (r?.flat ? paints[(r.flat.charCodeAt(0) + look.seed) % 4] : "#dcd8cc");
  const roomAt = (x: number, z: number) => p.rooms.find((r) => r.key !== "veranda" && x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d);

  // Floor plate and finishes
  S.box(0, -0.2, 0, p.w + 0.14, 0.2, p.d + 0.14, "#a8a297", K.concrete, { skip: "t" });
  S.quad([-p.w / 2 - 0.07, 0, p.d / 2 + 0.07], [p.w / 2 + 0.07, 0, p.d / 2 + 0.07], [p.w / 2 + 0.07, 0, -p.d / 2 - 0.07], [-p.w / 2 - 0.07, 0, -p.d / 2 - 0.07], "#8b867c", K.concrete);
  for (const r of p.rooms) {
    const [c, k] = floorLook[r.key], y = r.key === "bath" || r.key === "veranda" ? 0.006 : 0.012;
    if (r.key === "veranda") S.box(r.x + r.w / 2, -0.2, r.z + r.d / 2, r.w, 0.2, r.d, "#a8a297", K.concrete);
    S.quad([r.x, y, r.z + r.d], [r.x + r.w, y, r.z + r.d], [r.x + r.w, y, r.z], [r.x, y, r.z], c, k);
    // Soft dark edge where floor meets wall
    if (r.key !== "veranda" && r.w > 0.8 && r.d > 0.8) { const q = clearRect(p, r), e = 0.22, y2 = y + 0.002; for (const [a, b, c2, d] of [[[q.x, q.z], [q.x + q.w, q.z], [q.x + q.w - e, q.z + e], [q.x + e, q.z + e]], [[q.x + q.w, q.z + q.d], [q.x, q.z + q.d], [q.x + e, q.z + q.d - e], [q.x + q.w - e, q.z + q.d - e]], [[q.x, q.z + q.d], [q.x, q.z], [q.x + e, q.z + e], [q.x + e, q.z + q.d - e]], [[q.x + q.w, q.z], [q.x + q.w, q.z + q.d], [q.x + q.w - e, q.z + q.d - e], [q.x + q.w - e, q.z + e]]] as const) S.quad([d[0], y2, d[1]], [c2[0], y2, c2[1]], [b[0], y2, b[1]], [a[0], y2, a[1]], c, k, { low: 1, normal: [0, 1, 0] }); }
  }

  const slab = (axis: "x" | "z", line: number, from: number, to: number, y0: number, y1: number, t: number, cap: boolean) => {
    if (to - from < 0.01 || y1 - y0 < 0.01) return;
    const mid = (from + to) / 2, half = t / 2;
    const shift = t > 0.2 ? -Math.sign(line) * (t / 2) : 0, l = line + shift;
    const face = (s: 1 | -1) => {
      const at = l + s * half, [px, pz] = axis === "x" ? [mid, at + s * 0.05] : [at + s * 0.05, mid], r = roomAt(px, pz), c = r ? paint(r) : outside, k = r ? (r.key === "bath" || r.key === "toilet" ? K.mosaic : K.plaster) : outKind, col = r && (r.key === "bath" || r.key === "toilet") ? "#cfdad6" : c, low = y0 < 0.1 ? 0.84 : 1;
      if (axis === "x") { if (s > 0) S.quad([from, y0, at], [to, y0, at], [to, y1, at], [from, y1, at], col, k, { low }); else S.quad([to, y0, at], [from, y0, at], [from, y1, at], [to, y1, at], col, k, { low }); }
      else if (s > 0) S.quad([at, y0, to], [at, y0, from], [at, y1, from], [at, y1, to], col, k, { low }); else S.quad([at, y0, from], [at, y0, to], [at, y1, to], [at, y1, from], col, k, { low });
    };
    face(1); face(-1);
    if (mode === "full" && y0 < 0.1) for (const s of [1, -1]) {
      const e = l + s * (half + 0.007), [px, pz] = axis === "x" ? [mid, e + s * 0.05] : [e + s * 0.05, mid], r = roomAt(px, pz);
      if (r && !["bath", "toilet", "kitchen", "parking", "bare", "workshop", "duct"].includes(r.key)) { if (axis === "x") S.box(mid, 0, e, to - from, 0.1, 0.014, "#8c6f55", K.smooth); else S.box(e, 0, mid, 0.014, 0.1, to - from, "#8c6f55", K.smooth); }
    }
    const flat = (y: number, c: string, k: number) => { const a = l - half, b = l + half; if (axis === "x") S.quad([from, y, b], [to, y, b], [to, y, a], [from, y, a], c, k); else S.quad([a, y, to], [b, y, to], [b, y, from], [a, y, from], c, k); };
    if (cap) flat(y1, mode === "full" ? "#d8d3c6" : POCHE, K.smooth); else flat(y1, "#d8d3c6", K.smooth);
    if (axis === "x") { S.quad([to, y0, l + half], [to, y0, l - half], [to, y1, l - half], [to, y1, l + half], "#d9d4c6", K.plaster); S.quad([from, y0, l - half], [from, y0, l + half], [from, y1, l + half], [from, y1, l - half], "#d9d4c6", K.plaster); }
    else { S.quad([l - half, y0, to], [l + half, y0, to], [l + half, y1, to], [l - half, y1, to], "#d9d4c6", K.plaster); S.quad([l + half, y0, from], [l - half, y0, from], [l - half, y1, from], [l + half, y1, from], "#d9d4c6", K.plaster); }
    if (y0 > 1 && mode === "full") { const a = l - half, b = l + half; if (axis === "x") S.quad([from, y0, a], [to, y0, a], [to, y0, b], [from, y0, b], "#d0cbbd", K.plaster); else S.quad([a, y0, from], [b, y0, from], [b, y0, to], [a, y0, to], "#d0cbbd", K.plaster); }
  };
  for (const { wall: w, openings } of wallsOf(p)) {
    let at = w.from;
    // One wall can pass several rooms. It is drawn in lengths, so that each room gets its own paint.
    const ends = [...new Set(p.rooms.flatMap((r) => (w.axis === "x" ? (Math.abs(r.z - w.line) < 0.01 || Math.abs(r.z + r.d - w.line) < 0.01 ? [r.x, r.x + r.w] : []) : Math.abs(r.x - w.line) < 0.01 || Math.abs(r.x + r.w - w.line) < 0.01 ? [r.z, r.z + r.d] : [])))].sort((a, b) => a - b);
    const cut = (a: number, b: number, y0: number, y1: number, cap: boolean) => { let from = a; for (const e of ends) if (e > from + 0.02 && e < b - 0.02) { slab(w.axis, w.line, from, e, y0, y1, w.t, cap); from = e; } slab(w.axis, w.line, from, b, y0, y1, w.t, cap); };
    const piece = (a: number, b: number) => cut(a, b, 0, H, true);
    for (const o of openings) { piece(at, o.from); if (o.sill) slab(w.axis, w.line, o.from, o.to, 0, Math.min(H, o.sill), w.t, H <= o.sill); if (o.head < H) slab(w.axis, w.line, o.from, o.to, o.head, H, w.t, true); at = o.to; opening(o, w); }
    piece(at, w.to);
  }

  function opening(o: Opening, w: { axis: "x" | "z"; line: number; t: number; outer: boolean }) {
    const mid = (o.from + o.to) / 2, len = o.to - o.from, l = w.line - (w.t > 0.2 ? Math.sign(w.line) * w.t / 2 : 0);
    const part = (a: number, y: number, len2: number, h: number, thick: number, c: string, off = 0, k: number = K.smooth) => { if (y >= H) return; const hh = Math.min(h, H - y); if (w.axis === "x") S.box(a, y, l + off, len2, hh, thick, c, k); else S.box(l + off, y, a, thick, hh, len2, c, k); };
    if (o.win) {
      const c = look.seed % 2 ? "#6b4a34" : "#d9dad4", h = o.head - o.sill;
      part(mid, o.sill, len, 0.05, 0.1, c); part(mid, o.head - 0.05, len, 0.05, 0.1, c); part(o.from + 0.03, o.sill, 0.05, h, 0.1, c); part(o.to - 0.03, o.sill, 0.05, h, 0.1, c); if (len > 1) part(mid, o.sill, 0.05, h, 0.08, c);
      if (mode === "full") {
        const put = (bin: Bin, off: number, col: string, kind: number) => { const uv: [number, number, number, number] = [0, 0, len, h]; if (w.axis === "x") bin.quad([o.from, o.sill, l + off], [o.to, o.sill, l + off], [o.to, o.head, l + off], [o.from, o.head, l + off], col, kind, { uv }); else bin.quad([l + off, o.sill, o.to], [l + off, o.sill, o.from], [l + off, o.head, o.from], [l + off, o.head, o.to], col, kind, { uv }); };
        const out = Math.sign(w.line) * 0.1;
        put(P, 0, "#dfeaea", 0); put(R, out, look.seed % 2 ? "#39453f" : "#8d8f88", 0);
        const r = p.rooms.find((q) => q.id === o.win!.room);
        if (r && ["bed", "living", "study"].includes(r.key)) { const c2 = fabrics[(look.seed + (r.n ?? 3)) % 6], off = -Math.sign(w.line) * 0.17; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) part(mid + s * (len / 2 + 0.12 - i * 0.075), 0.16, 0.055, o.head + 0.12 - 0.16, 0.05 + (i % 2) * 0.03, c2, off, K.carpet); part(mid, o.head + 0.12, len + 0.5, 0.03, 0.03, "#b8934a", off); }
      }
    }
    const d = o.door;
    if (!d) return;
    if (!d.shutter) { const c = "#6b4a34"; part(o.from + 0.02, 0, 0.045, o.head, w.t + 0.03, c); part(o.to - 0.02, 0, 0.045, o.head, w.t + 0.03, c); if (o.head < H) part(mid, o.head - 0.045, len, 0.045, w.t + 0.03, c); }
    if (d.open || d.shutter) return;
    // The leaf stands open against its hinge, inside the room it swings into
    const into = p.rooms.find((r) => r.id === d.into)!, dir = w.axis === "x" ? Math.sign(into.z + into.d / 2 - d.z) : Math.sign(into.x + into.w / 2 - d.x), hx = (w.axis === "x" ? d.x : d.z) + d.hinge * (d.w / 2 - 0.05), hh = Math.min(H, 2.05), wet = into.key === "bath" || into.key === "toilet", c = wet ? "#9fb3b4" : "#7a5236", reach = d.w - 0.06, base = l + dir * w.t / 2;
    if (w.axis === "x") S.box(hx, 0.01, base + dir * reach / 2, 0.04, hh, reach, c, K.wood); else S.box(base + dir * reach / 2, 0.01, hx, reach, hh, 0.04, c, K.wood);
    if (mode === "full") { if (w.axis === "x") S.box(hx - d.hinge * 0.05, 1, base + dir * (reach - 0.1), 0.05, 0.03, 0.12, "#c9b06a"); else S.box(base + dir * (reach - 0.1), 1, hx - d.hinge * 0.05, 0.12, 0.03, 0.05, "#c9b06a"); }
    if (mode === "plan") { const n = 10, y = CUT_HEIGHT + 0.02; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI / 2, b = ((i + 1) / n) * Math.PI / 2, q = (t: number): [number, number, number] => { const al = hx - d.hinge * Math.sin(t) * reach, ou = base + dir * Math.cos(t) * reach; return w.axis === "x" ? [al, y, ou] : [ou, y, al]; }; S.bar(q(a), q(b), 0.012, POCHE); } }
  }

  // Veranda rails
  for (const r of p.rooms.filter((q) => q.key === "veranda")) {
    const s = r.z > 0 ? 1 : -1, zo = s > 0 ? r.z + r.d : r.z, zi = s > 0 ? r.z : r.z + r.d;
    for (const [x0, z0, x1, z1] of [[r.x, zo, r.x + r.w, zo], [r.x, zi, r.x, zo], [r.x + r.w, zi, r.x + r.w, zo]]) { const l = Math.hypot(x1 - x0, z1 - z0); R.quad([x0, 0, z0], [x1, 0, z1], [x1, 1, z1], [x0, 1, z0], "#3a443f", 1, { uv: [0, 0, l, 1] }); S.bar([x0, 1, z0], [x1, 1, z1], 0.03, "#3a443f"); }
  }
  for (const i of p.items) furniture(S, i, p, look.seed, mode);
  if (mode !== "plan") for (const i of p.items) decor(S, i, p, look.seed, mode);
  // A few framed pictures and tube lights make rooms read as lived in
  if (mode === "full") for (const r of p.rooms) if (["living", "bed", "dining", "kitchen", "shop", "class", "office"].includes(r.key)) { const q = clearRect(p, r); S.box(q.x + q.w / 2, 2.52, q.z + 0.04, 1.15, 0.06, 0.07, "#f4f6f0", K.lamp); }
  const fans = p.rooms.filter(fanRooms).filter((r) => r.w * r.d > 6).map((r): [number, number] => { const q = clearRect(p, r); return [q.x + q.w / 2, q.z + q.d / 2]; });
  return { solid: S, pane: P, grille: R, fans };
}

const rugs = [["#7c2f2f", "#d3b98a"], ["#2f4a5c", "#c9bfa6"], ["#5a6238", "#d8c79a"], ["#6b4a34", "#dccfb0"]];
/** Rugs under low tables, and a framed picture where a sofa, bed or desk stands against a free wall. */
function decor(S: Bin, i: Item, p: FloorPlan, seed: number, mode: CutMode) {
  const room = p.rooms.find((r) => r.id === i.room)!, q = clearRect(p, room), n = Math.abs(Math.round(i.x * 3 + i.z * 5) + seed);
  if (i.type === "coffee") {
    const [edge, field] = rugs[n % 4], x0 = Math.max(q.x + 0.1, i.x - i.w / 2 - 0.55), x1 = Math.min(q.x + q.w - 0.1, i.x + i.w / 2 + 0.55), z0 = Math.max(q.z + 0.1, i.z - i.d / 2 - 0.55), z1 = Math.min(q.z + q.d - 0.1, i.z + i.d / 2 + 0.55);
    for (const [g, y, c] of [[0, 0.018, edge], [0.09, 0.02, field], [0.14, 0.022, edge], [0.3, 0.024, field], [0.36, 0.026, edge]] as const) if (x1 - x0 > 2 * g + 0.1 && z1 - z0 > 2 * g + 0.1) S.quad([x0 + g, y, z1 - g], [x1 - g, y, z1 - g], [x1 - g, y, z0 + g], [x0 + g, y, z0 + g], c, K.carpet);
  }
  if (mode !== "full" || !["sofa", "bed", "cot", "desk", "coffee"].includes(i.type)) return;
  const [bx, bz] = [[0, -1], [-1, 0], [0, 1], [1, 0]][i.face], alongX = bz !== 0, line = alongX ? (bz < 0 ? q.z : q.z + q.d) : bx < 0 ? q.x : q.x + q.w;
  const gap = alongX ? Math.abs(i.z + (bz * i.d) / 2 - line) : Math.abs(i.x + (bx * i.w) / 2 - line), here = alongX ? i.x : i.z;
  if (gap > 0.25) return;
  const taken = [...p.windows.map((v) => ({ ...v, reach: v.w / 2 + 0.35 })), ...p.doors.map((v) => ({ ...v, reach: v.w / 2 + 0.1 }))].some((v) => (alongX ? v.axis === "x" && Math.abs(v.z - line) < 0.4 : v.axis === "z" && Math.abs(v.x - line) < 0.4) && Math.abs((alongX ? v.x : v.z) - here) < v.reach + 0.45);
  if (taken) return;
  const wide = i.type === "desk" ? 0.4 : 0.72, high = i.type === "desk" ? 0.5 : 0.48, off = alongX ? -bz * 0.02 : -bx * 0.02, art = [["#d9cfb4", "#3f6a50", "#8f2f29"], ["#cdd6d6", "#2f4b63", "#c9a24a"], ["#e2d6bf", "#a55f45", "#33474f"]][n % 3];
  const put = (a: number, y: number, w: number, h: number, t: number, c: string) => (alongX ? S.box(here + a, y, line + off, w, h, t, c) : S.box(line + off, y, here + a, t, h, w, c));
  put(0, 1.45, wide, high, 0.03, "#3b2a1e"); put(0, 1.485, wide - 0.07, high - 0.07, 0.036, art[0]); put(-wide * 0.12, 1.52, wide * 0.34, high * 0.42, 0.04, art[1]); put(wide * 0.17, 1.55, wide * 0.2, high * 0.55, 0.043, art[2]);
}

const right = [[1, 0], [0, -1], [-1, 0], [0, 1]], ahead = [[0, 1], [1, 0], [0, -1], [-1, 0]];
function furniture(S: Bin, i: Item, p: FloorPlan, seed: number, mode: CutMode) {
  const f = i.face, odd = f % 2 === 1, W = odd ? i.d : i.w, D = odd ? i.w : i.d, room = p.rooms.find((r) => r.id === i.room)!;
  const pick = (list: string[], n = 0) => list[Math.abs(Math.round(i.x * 5 + i.z * 7) + seed + n) % list.length];
  /** a runs along the piece's back, b from its back (-D/2) to its front (D/2). */
  const at = (a: number, b: number): [number, number] => [i.x + right[f][0] * a + ahead[f][0] * b, i.z + right[f][1] * a + ahead[f][1] * b];
  const B = (a: number, y: number, b: number, w: number, h: number, d: number, c: string, k: number = K.smooth) => { const [x, z] = at(a, b); S.box(x, y, z, odd ? d : w, h, odd ? w : d, c, k); };
  const C = (a: number, y: number, b: number, r: number, h: number, c: string, sides = 10, top = r, k: number = K.smooth) => { const [x, z] = at(a, b); S.cyl(x, y, z, r, h, c, k, sides, top); };
  const wood = pick(["#7b5234", "#6a4128", "#94693f"]), cloth = fabrics[(seed + (room.n ?? 1) * 2 + (room.flat?.charCodeAt(0) ?? 0)) % 6], pale = "#ebe6d9";
  switch (i.type) {
    case "bed": case "cot": {
      const m = 0.42;
      B(0, 0.1, 0.03, W, 0.2, D - 0.06, wood, K.wood); for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * (W / 2 - 0.05), 0, b * (D / 2 - 0.07), 0.08, 0.12, 0.08, wood, K.wood);
      B(0, 0.1, -D / 2 + 0.035, W, i.type === "bed" ? 0.95 : 0.6, 0.06, wood, K.wood); B(0, 0.1, D / 2 - 0.03, W, 0.42, 0.05, wood, K.wood);
      B(0, 0.3, 0.03, W - 0.06, 0.16, D - 0.14, pale, K.carpet); B(0, m + 0.035, D * 0.16, W - 0.02, 0.05, D * 0.58, cloth, K.carpet); B(0, m + 0.08, -D * 0.1, W - 0.02, 0.03, 0.22, "#d8cdb6", K.carpet);
      const n = W > 1.3 ? 2 : 1; for (let q = 0; q < n; q++) { const a = n === 1 ? 0 : (q - 0.5) * W * 0.47; B(a, m + 0.04, -D / 2 + 0.33, Math.min(0.62, W * 0.42), 0.11, 0.38, "#f3efe4", K.carpet); B(a, m + 0.14, -D / 2 + 0.33, Math.min(0.5, W * 0.34), 0.03, 0.28, "#e6dfcf", K.carpet); }
      break;
    }
    case "wardrobe": B(0, 0.06, 0, W, i.h - 0.1, D, wood, K.wood); B(0, i.h - 0.05, 0, W + 0.03, 0.05, D + 0.03, wood, K.wood); B(0, 0, 0, W - 0.08, 0.06, D - 0.08, "#2f241b"); for (let q = 0; q < Math.round(W / 0.55); q++) { const n = Math.round(W / 0.55), a = -W / 2 + (W * (q + 0.5)) / n; B(a, 0.14, D / 2 + 0.008, W / n - 0.03, i.h - 0.28, 0.016, q === 1 ? "#a9b6b8" : pick(["#8a5f3e", "#76482d"]), q === 1 ? K.smooth : K.wood); B(a + W / n / 2 - 0.07, 0.95, D / 2 + 0.025, 0.02, 0.16, 0.025, "#c9b06a"); } break;
    case "sofa": B(0, 0.08, 0, W, 0.3, D, cloth, K.carpet); B(0, 0.3, -D / 2 + 0.13, W, 0.5, 0.24, cloth, K.carpet); for (const a of [-1, 1]) B(a * (W / 2 - 0.09), 0.3, 0.02, 0.18, 0.28, D - 0.06, cloth, K.carpet); { const n = W > 1.7 ? 3 : 2, w = (W - 0.4) / n; for (let q = 0; q < n; q++) { B(-W / 2 + 0.2 + w * (q + 0.5), 0.38, 0.09, w - 0.03, 0.12, D - 0.36, pick(["#cdbf9f", "#b9b39f"]), K.carpet); } B(-W * 0.28, 0.5, -0.12, 0.38, 0.32, 0.13, "#c28f3d", K.carpet); } for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * (W / 2 - 0.08), 0, b * (D / 2 - 0.08), 0.06, 0.09, 0.06, "#2f241b"); break;
    case "coffee": B(0, 0.36, 0, W, 0.04, D, wood, K.wood); B(0, 0.12, 0, W - 0.14, 0.025, D - 0.12, wood, K.wood); for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * (W / 2 - 0.05), 0, b * (D / 2 - 0.05), 0.05, 0.36, 0.05, wood, K.wood); B(-0.2, 0.4, 0.05, 0.24, 0.03, 0.18, "#c0503c"); C(0.2, 0.4, -0.04, 0.05, 0.08, "#eee9dc", 8); break;
    case "tv": B(0, 0.08, 0, W, 0.42, D, wood, K.wood); for (let q = 0; q < 3; q++) B(-W / 2 + (W * (q + 0.5)) / 3, 0.13, D / 2 + 0.006, W / 3 - 0.03, 0.32, 0.012, "#94693f", K.wood); B(0, 0.58, -D / 2 + 0.12, Math.min(1.15, W * 0.78), 0.64, 0.05, "#101314"); B(0, 0.5, -D / 2 + 0.12, 0.3, 0.08, 0.16, "#202425"); break;
    case "table": {
      const tw = Math.max(0.75, Math.min(W, D) - 0.95), tl = Math.max(1.0, Math.max(W, D) - 0.5), flip = D > W, w = flip ? tw : tl, d = flip ? tl : tw;
      B(0, 0.71, 0, w, 0.045, d, wood, K.wood); for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * (w / 2 - 0.07), 0, b * (d / 2 - 0.07), 0.065, 0.71, 0.065, wood, K.wood);
      const n = tl > 1.35 ? 3 : 2; for (const s of [-1, 1]) for (let q = 0; q < n; q++) { const along = -tl / 2 + (tl * (q + 0.5)) / n, off = s * (tw / 2 + 0.18), [a, b] = flip ? [off, along] : [along, off]; B(a, 0.42, b, 0.4, 0.04, 0.4, "#b08a5a", K.wood); for (const u of [-1, 1]) for (const v of [-1, 1]) B(a + u * 0.17, 0, b + v * 0.17, 0.035, 0.42, 0.035, wood, K.wood); const back = s * 0.185; if (flip) B(a + back, 0.44, b, 0.035, 0.46, 0.38, wood, K.wood); else B(a, 0.44, b + back, 0.38, 0.46, 0.035, wood, K.wood); }
      C(0, 0.755, 0, 0.17, 0.02, "#e8e3d4", 14, 0.2); C(0, 0.77, 0, 0.1, 0.09, "#c98a35", 10, 0.04, K.leaf); for (const s of [-1, 1]) { const [a, b] = flip ? [0, s * tl * 0.3] : [s * tl * 0.3, 0]; C(a, 0.755, b, 0.12, 0.015, "#f3f1ea", 12); } break;
    }
    case "desk": B(0, 0.71, 0, W, 0.04, D, wood, K.wood); for (const a of [-1, 1]) B(a * (W / 2 - 0.03), 0, 0, 0.04, 0.71, D - 0.05, wood, K.wood); B(-W * 0.2, 0.75, -0.05, 0.42, 0.28, 0.03, "#15191a"); B(W * 0.26, 0.75, 0, 0.2, 0.09, 0.26, "#8c4a3c"); break;
    case "counter": {
      B(0, 0.08, 0, W, i.h - 0.13, D - 0.03, room.key === "pantry" ? "#8f8a7e" : pick(["#8b5a3c", "#50706a", "#a08a5e"]), K.wood); B(0, 0, -0.04, W, 0.08, D - 0.14, "#2b2927"); B(0, i.h - 0.05, 0.01, W + 0.02, 0.05, D, "#4a4a49", K.smooth);
      for (let q = 1; q < Math.round(W / 0.5); q++) B(-W / 2 + (W * q) / Math.round(W / 0.5), 0.12, D / 2 - 0.012, 0.012, i.h - 0.22, 0.012, "#2f2a25");
      const s = -W / 2 + 0.42, hx = W / 2 - 0.45; B(s, i.h - 0.02, 0, 0.5, 0.025, 0.38, "#c9cdcd"); B(s, i.h + 0.004, 0, 0.42, 0.006, 0.3, "#5c6466"); C(s, i.h, -0.21, 0.014, 0.24, "#c9cdcd", 6); B(s, i.h + 0.22, -0.13, 0.024, 0.024, 0.17, "#c9cdcd");
      B(hx, i.h, 0, 0.6, 0.06, 0.36, "#23282a"); for (const a of [-0.15, 0.15]) { C(hx + a, i.h + 0.06, 0, 0.09, 0.02, "#565c5e", 10); } C(hx - 0.15, i.h + 0.08, 0, 0.13, 0.13, "#b9bdbd", 12, 0.14);
      if (mode === "full" && W > 1.7) { B(0, 1.5, -D / 2 + 0.17, W, 0.6, 0.32, pick(["#a3754c", "#688781", "#b8a274"]), K.wood); }
      break;
    }
    case "fridge": B(0, 0.04, 0, W, i.h - 0.04, D, pick(["#c9cdcc", "#8f1f24", "#5b6a72"])); B(0, i.h * 0.66, D / 2 + 0.003, W - 0.02, 0.012, 0.008, "#22282a"); B(-W / 2 + 0.07, 0.65, D / 2 + 0.02, 0.025, 0.36, 0.03, "#e6e8e6"); B(-W / 2 + 0.07, i.h * 0.7, D / 2 + 0.02, 0.025, 0.28, 0.03, "#e6e8e6"); break;
    case "wc": B(0, 0, -D / 2 + 0.1, W - 0.02, 0.76, 0.18, "#f4f4ef"); C(0, 0, 0.08, 0.14, 0.38, "#f4f4ef", 12, 0.19); C(0, 0.38, 0.08, 0.2, 0.035, "#e4e5e0", 14, 0.19); B(W / 2 - 0.01, 0.55, 0.02, 0.02, 0.14, 0.05, "#c9cdcd"); break;
    case "basin": C(0, 0, -0.02, 0.07, 0.72, "#f0f0ea", 8); B(0, 0.7, 0, W - 0.04, 0.13, D - 0.03, "#f6f6f1"); B(0, 0.826, 0.02, W - 0.16, 0.006, D - 0.16, "#b8c4c4"); C(0, 0.83, -D / 2 + 0.07, 0.014, 0.13, "#c9cdcd", 6); if (mode === "full") B(0, 1.2, -D / 2 + 0.012, 0.44, 0.62, 0.02, "#a9b9bc"); break;
    case "shower": B(0, 0.012, 0, W, 0.02, D, "#7f9a9c", K.mosaic); C(0, 0.03, 0, 0.05, 0.008, "#30383a", 8); C(-W / 2 + 0.17, 0, D / 2 - 0.2, 0.14, 0.3, "#b23a34", 10, 0.17); if (mode === "full") { C(0, 0.8, -D / 2 + 0.03, 0.012, 1.3, "#c9cdcd", 6); C(0, 2.02, -D / 2 + 0.2, 0.08, 0.02, "#c9cdcd", 10); } break;
    case "plant": { C(0, 0, 0, W * 0.3, 0.32, "#a55f45", 10, W * 0.42, K.plaster); const [x, z] = at(0, 0); for (let q = 0; q < 9; q++) { const a = q * 0.7 + i.x, l = W * (0.45 + (q % 3) * 0.12), hh = i.h * (0.55 + (q % 4) * 0.13); S.quad([x, 0.3, z], [x + Math.cos(a) * l * 0.6, hh * 0.75, z + Math.sin(a) * l * 0.6], [x + Math.cos(a) * l, hh, z + Math.sin(a) * l], [x + Math.cos(a + 0.45) * l * 0.62, hh * 0.86, z + Math.sin(a + 0.45) * l * 0.62], "#557245", K.leaf); S.quad([x, 0.3, z], [x + Math.cos(a + 0.45) * l * 0.62, hh * 0.86, z + Math.sin(a + 0.45) * l * 0.62], [x + Math.cos(a) * l, hh, z + Math.sin(a) * l], [x + Math.cos(a) * l * 0.6, hh * 0.75, z + Math.sin(a) * l * 0.6], "#4a6640", K.leaf); } break; }
    case "shelf": case "bookcase": { const n = Math.round(i.h / 0.4); for (const a of [-1, 1]) B(a * (W / 2 - 0.02), 0, 0, 0.035, i.h, D, wood, K.wood); B(0, 0, -D / 2 + 0.01, W, i.h, 0.015, wood, K.wood); for (let q = 0; q <= n; q++) B(0, (q * (i.h - 0.03)) / n, 0, W - 0.04, 0.025, D, wood, K.wood); const goods = i.type === "bookcase" ? ["#7c2f2a", "#2f4b63", "#c0a15a", "#486048", "#d5cfbf"] : ["#b9483e", "#c99b3c", "#4d7a86", "#e4dfd0", "#6b8b52", "#9a5f86"]; for (let q = 0; q < n; q++) { let a = -W / 2 + 0.06; let j = 0; while (a < W / 2 - 0.12) { const w = i.type === "bookcase" ? 0.05 + ((q * 7 + j * 3) % 4) * 0.015 : 0.13 + ((q * 5 + j * 3) % 4) * 0.05, h = 0.16 + ((q * 3 + j * 5) % 5) * 0.03; if (a + w > W / 2 - 0.05) break; if ((q + j * 2 + seed) % 7) B(a + w / 2, (q * (i.h - 0.03)) / n + 0.025, 0.02, w * 0.92, h, D * 0.62, goods[(q * 2 + j + seed) % goods.length]); a += w; j++; } } break; }
    case "washer": B(0, 0, 0, W, i.h, D, "#e2e4e1"); B(0, 0.25, D / 2 + 0.005, 0.34, 0.34, 0.01, "#39464b"); break;
    case "shopcounter": B(0, 0, 0, W, i.h - 0.04, D, wood, K.wood); B(0, i.h - 0.04, 0, W + 0.04, 0.04, D + 0.04, "#9fb4b4"); B(W * 0.25, i.h, 0, 0.26, 0.2, 0.2, "#2b3033"); break;
    case "goods": for (let q = 0; q < 4; q++) { const a = (q % 2 - 0.5) * W * 0.48, b = (Math.floor(q / 2) - 0.5) * D * 0.48, h = i.h * (0.55 + ((q * 3 + seed) % 4) * 0.15); B(a, 0, b, W * 0.44, h, D * 0.44, ["#b58a57", "#a67c4a", "#8e9a6a", "#c0b89f"][(q + seed) % 4], K.carpet); } break;
    case "deskrow": for (const s of [-1, 1]) { B(0, 0.7, s * 0.3, W, 0.035, 0.56, "#c9b48c", K.wood); B(-0.25, 0.74, s * 0.16, 0.44, 0.3, 0.03, "#15191a"); B(0.1, 0.4, s * 0.62, 0.4, 0.05, 0.16, "#2f3a40"); } for (const a of [-1, 1]) B(a * (W / 2 - 0.03), 0, 0, 0.04, 0.7, 1.1, "#7d8283"); B(0, 0.7, 0, W, 0.38, 0.03, "#8fa0a0", K.carpet); break;
    case "meeting": B(0, 0.7, 0, W - 0.9, 0.045, D - 0.95, "#8a6540", K.wood); B(0, 0, 0, W * 0.4, 0.7, 0.3, "#5b4631", K.wood); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { const a = (q - 1) * (W - 1) * 0.32, b = s * (D / 2 - 0.25); B(a, 0.42, b, 0.42, 0.06, 0.4, "#2f3a40", K.carpet); B(a, 0.48, b + s * 0.19, 0.42, 0.42, 0.05, "#2f3a40", K.carpet); C(a, 0, b, 0.03, 0.42, "#8a8f90", 6); } break;
    case "car": { const c = pick(["#d8d8d2", "#7c1f1f", "#2f3b4a", "#9aa0a2"]); B(0, 0.28, 0, W, 0.52, D, c); B(0, 0.8, -0.1, W * 0.88, 0.5, D * 0.54, "#1d2528"); B(0, 1.28, -0.1, W * 0.82, 0.05, D * 0.42, c); for (const a of [-1, 1]) for (const b of [-1, 1]) B(a * (W / 2 - 0.09), 0, b * D * 0.3, 0.2, 0.58, 0.58, "#191b1b"); break; }
    case "motorbike": B(0, 0.45, 0, 0.24, 0.3, 1.0, pick(["#8f1f24", "#20262b", "#2f4b63"])); B(0, 0.72, -0.22, 0.24, 0.08, 0.6, "#17191a"); for (const b of [-0.68, 0.68]) B(0, 0, b, 0.1, 0.56, 0.56, "#17191a"); B(0, 0.95, 0.42, 0.66, 0.04, 0.04, "#9aa0a2"); break;
    case "column": B(0, 0, 0, W, Math.min(i.h, mode === "full" ? 2.8 : CUT_HEIGHT), D, "#a5a096", K.concrete); break;
    case "bench": B(0, 0.7, 0.24, W, 0.035, 0.36, "#a9814f", K.wood); B(0, 0.4, -0.24, W, 0.035, 0.26, "#a9814f", K.wood); for (const a of [-1, 1]) B(a * (W / 2 - 0.05), 0, 0, 0.05, 0.7, 0.75, "#6a4128", K.wood); break;
    case "blackboard": B(0, 0.85, 0, W, mode === "full" ? 1.2 : 0.28, D * 0.5, "#24382f"); B(0, 0.8, 0.02, W, 0.05, D * 0.8, wood, K.wood); break;
    case "minbar": for (let q = 0; q < 3; q++) B(0, 0, D / 2 - 0.25 - q * 0.45, W, 0.24 * (q + 1), 0.45, "#7b5234", K.wood); B(-W / 2 + 0.04, 0, -0.1, 0.06, 1.3, D - 0.3, "#7b5234", K.wood); break;
    case "carpet": B(0, 0.012, 0, W, 0.012, D, "#2f6a53", K.carpet); for (let q = 0; q < Math.floor(W / 0.62); q++) B(-W / 2 + 0.36 + q * 0.62, 0.025, 0, 0.03, 0.004, D * 0.9, "#c9b06a", K.carpet); break;
    case "tap": B(0, 0, -D / 2 + 0.1, W, 0.9, 0.18, "#c5d3cf", K.mosaic); B(0, 0, 0.08, W, 0.12, D - 0.2, "#aebfbb", K.mosaic); for (let q = 0; q < Math.floor(W / 0.7); q++) { B(-W / 2 + 0.4 + q * 0.7, 0.6, -D / 2 + 0.23, 0.04, 0.05, 0.1, "#c9b06a"); C(-W / 2 + 0.4 + q * 0.7, 0.12, 0.2, 0.15, 0.24, "#9aa59f", 10); } break;
    case "machine": B(0, 0, 0, W, 0.75, D, "#55686b"); B(-W * 0.25, 0.75, 0, W * 0.35, 0.5, D * 0.6, "#6f8486"); C(W * 0.22, 0.75, 0, 0.16, 0.28, "#9aa0a2", 12); B(W * 0.42, 0.75, 0, 0.1, 0.35, 0.1, "#b23a34"); break;
    case "bricks": for (let q = 0; q < 3; q++) B((q % 2) * 0.05, q * 0.26, 0, W - q * 0.2, 0.25, D - q * 0.12, "#a55a40", K.brick); break;
    case "chairs": break;
    case "lift": B(0, 0, 0, W, Math.min(mode === "full" ? 2.4 : CUT_HEIGHT, i.h), D, "#8f9797"); B(0, 0, D / 2 + 0.01, 0.02, Math.min(mode === "full" ? 2.1 : CUT_HEIGHT, 2.1), 0.02, "#2b3033"); break;
    case "stairs": {
      // Two flights side by side with a landing at the far end
      const land = Math.min(1, D * 0.25), run = D - land, n = 9, top = mode === "full" ? 2.9 : 2.0, half = W / 2 - 0.04;
      for (let q = 0; q < n; q++) { const b = D / 2 - (run * (q + 0.5)) / n, h1 = ((q + 1) / n) * (top / 2), h2 = top - (q / n) * (top / 2); if (h1 <= 5) B(-W / 4, 0, b, half, h1, run / n + 0.01, "#b9b4a8", K.concrete); if (mode === "full" || h2 < CUT_HEIGHT + 0.6) B(W / 4, Math.max(0, h2 - 0.3), b, half, 0.3, run / n + 0.01, "#b9b4a8", K.concrete); }
      B(0, 0, -D / 2 + land / 2, W, top / 2, land, "#b9b4a8", K.concrete); break;
    }
  }
}

/** Where to stand in a room, and where to look, so that most of it is in view. */
export function standIn(p: FloorPlan, r: Room): { x: number; z: number; lookX: number; lookZ: number } {
  const q = clearRect(p, r), win = p.windows.find((v) => v.room === r.id), cx = q.x + q.w / 2, cz = q.z + q.d / 2;
  const tall = p.items.filter((i) => i.room === r.id && i.h > 0.3);
  let best = { x: cx, z: cz, score: -Infinity };
  const n = 9, m = Math.min(0.32, q.w / 2.2, q.d / 2.2);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const x = q.x + m + ((q.w - 2 * m) * i) / n, z = q.z + m + ((q.d - 2 * m) * j) / n;
    if (tall.some((t) => Math.abs(t.x - x) < t.w / 2 + 0.24 && Math.abs(t.z - z) < t.d / 2 + 0.24)) continue;
    if (p.doors.some((d) => d.into === r.id && !d.open && Math.hypot(d.x - x, d.z - z) < 0.55)) continue;
    let score = Math.hypot(x - cx, z - cz); if (win) score += 0.45 * Math.hypot(x - win.x, z - win.z);
    // A wardrobe close by would fill the view
    for (const t of tall) if (t.h > 1.2 && Math.hypot(t.x - x, t.z - z) < 1.3) score -= 0.6;
    // Neither should a column in the middle of the line of sight
    for (const t of tall) if (t.type === "column") { const l = Math.hypot(cx - x, cz - z) || 1, along = ((t.x - x) * (cx - x) + (t.z - z) * (cz - z)) / l, aside = Math.abs((t.x - x) * (cz - z) - (t.z - z) * (cx - x)) / l; if (along > 0 && along < 7) score -= Math.max(0, 1.5 - aside) * 4; }
    if (score > best.score) best = { x, z, score };
  }
  const far = { x: cx * 2 - best.x, z: cz * 2 - best.z };
  if (Math.hypot(far.x - best.x, far.z - best.z) < 0.6) { far.x = win ? win.x : best.x + 1; far.z = win ? win.z : best.z; }
  return { x: best.x, z: best.z, lookX: far.x, lookZ: far.z };
}
