import { floorUse, floorY, planOf, type Building } from "../city/district";

import type { FloorPlan, Win } from "../plan/types";
import { seeded } from "../world/registry";
import { G, glassInfo, K, type Bins } from "./bin";

export interface Detail { /** Sunshades, sills, coolers and pipes. */ fine: boolean }
const letters = ["A", "B", "C", "D"];
const out3 = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const;

/** A flat rectangle on an outside wall, "off" metres proud of it. */
function onWall(bin: Bins["glass"], v: Pick<Win, "side" | "x" | "z" | "w">, y: number, h: number, off: number, color: readonly number[] | string, kind: number, uv?: [number, number, number, number]) {
  const [nx, nz] = out3[v.side], x = v.x + nx * off, z = v.z + nz * off, tx = nz, tz = -nx, r = v.w / 2;
  bin.quad([x - tx * r, y, z - tz * r], [x + tx * r, y, z + tz * r], [x + tx * r, y + h, z + tz * r], [x - tx * r, y + h, z - tz * r], color, kind, { uv });
}
function ledge(bins: Bins, v: Pick<Win, "side" | "x" | "z">, y: number, len: number, deep: number, thick: number, color: string, kind: number = K.concrete) {
  const [nx, nz] = out3[v.side], along = nx === 0;
  bins.solid.box(v.x + nx * deep / 2, y, v.z + nz * deep / 2, along ? len : deep, thick, along ? deep : len, color, kind, { skip: { n: "s", s: "n", e: "w", w: "e" }[v.side] });
}

export function buildExterior(b: Building, bins: Bins, detail: Detail, only?: { floors?: number[]; roof?: boolean; skipGlassOf?: number }) {
  const rnd = seeded(b.seed + 11), turn = b.turn;
  for (const k of Object.values(bins)) { k.building = b.index; k.place(b.x, b.z, turn); }
  const { w, d } = b, hw = w / 2, hd = d / 2, S = bins.solid;
  const tin = b.kind === "shed" || b.kind === "tinhouse", bare = b.kind === "construction";
  const wallKind = tin ? K.tin : b.brick ? K.brick : K.plaster;
  const wall = tin ? ["#8f9a9b", "#7f9391", "#9a8d7c", "#6f8a91"][b.seed % 4] : b.brick && b.kind !== "nodirpar" ? ["#a2583f", "#96503c", "#ab6448"][b.seed % 3] : b.wall;
  const band = b.trim, metal = ["#3d4a43", "#5a4636", "#8a8c84", "#4a5a66"][b.seed % 4];
  const cap = b.seed % 3, acRate = b.kind === "office" ? 0.8 : b.storeys > 5 ? 0.4 : 0.2;
  const wants = (f: number) => !only?.floors || only.floors.includes(f);

  for (let f = 0; f < b.storeys; f++) {
    for (const k of Object.values(bins)) k.floor = f;
    const y = floorY(b, f), h = floorY(b, f + 1) - y, use = floorUse(b, f), plan = planOf(b, f), low = f === 0 ? 0.72 : 0.94;
    const r = seeded(b.seed + f * 97);
    if (!wants(f)) continue;
    if (bare) { shellFloor(b, bins, f, y, h, r); continue; }
    if (use === "parking") { stilts(b, bins, plan, y, h, metal, band); continue; }
    if (b.kind === "school") { schoolFloor(b, bins, plan, y, h, f, wall, band); continue; }

    // Walls, with the floor slab showing as a thin ledge
    const shops = use === "shops" ? plan.doors.filter((q) => q.shutter) : [];
    S.quad([-hw, y, hd], [hw, y, hd], [hw, y + h, hd], [-hw, y + h, hd], wall, wallKind, { low });
    S.quad([hw, y, -hd], [-hw, y, -hd], [-hw, y + h, -hd], [hw, y + h, -hd], wall, wallKind, { low });
    S.quad([hw, y, hd], [hw, y, -hd], [hw, y + h, -hd], [hw, y + h, hd], wall, wallKind, { low });
    S.quad([-hw, y, -hd], [-hw, y, hd], [-hw, y + h, hd], [-hw, y + h, -hd], wall, wallKind, { low });
    // The top of the storey, seen when floors stand apart
    S.quad([-hw, y + h - 0.01, hd], [hw, y + h - 0.01, hd], [hw, y + h - 0.01, -hd], [-hw, y + h - 0.01, -hd], "#a9a49a", K.concrete);
    S.quad([-hw, y, -hd], [hw, y, -hd], [hw, y, hd], [-hw, y, hd], "#8f8a80", K.concrete);
    if (!tin && f > 0) S.box(0, y - 0.13, 0, w + 0.16, 0.22, d + 0.16, band, K.concrete, { skip: "tb" });

    const verandas = plan.rooms.filter((q) => q.key === "veranda");
    if (use === "office" || (b.kind === "market" && f > 1)) ribbon(b, bins, y, h, r, detail);
    else for (const v of plan.windows) {
      const onV = verandas.find((q) => (v.side === "s" ? q.z > 0 : v.side === "n" && q.z < 0) && Math.abs(v.x - (q.x + q.w / 2)) < q.w / 2);
      const room = plan.rooms.find((q) => q.id === v.room)!, stair = room.key === "stair" || room.key === "lobby" || room.key === "bath" || room.key === "store" || room.key === "toilet";
      const unit = b.kind === "nodirpar" && room.flat ? (f - 1) * 4 + letters.indexOf(room.flat) : -1;
      if (b.kind === "mosque") { const tall = Math.min(h - 0.9, 2.5); onWall(bins.glass, { ...v, w: 1.35 }, y + 0.55, tall, 0.03, glassInfo(r(), 1.35, tall), G.arch); if (detail.fine) onWall(S, { ...v, w: 1.75 }, y + 0.4, tall + 0.4, 0.012, "#dfe2d4", K.plaster); continue; }
      const seed = r(), type = unit >= 0 ? G.unit : stair ? G.stair : G.home, info = glassInfo(seed, v.w, v.h);
      if (unit >= 0) info[0] = unit;
      onWall(bins.glass, v, y + v.sill, v.h, 0.02, info, type);
      if (detail.fine && !stair && !onV && !tin) {
        ledge(bins, v, y + v.sill + v.h + 0.04, v.w + 0.35, b.brick ? 0.36 : 0.5, 0.07, band);
        ledge(bins, v, y + v.sill - 0.07, v.w + 0.16, 0.13, 0.06, band);
      } else if (!stair && !onV && !tin) ledge(bins, v, y + v.sill + v.h + 0.04, v.w + 0.3, 0.42, 0.07, band);
      if (detail.fine && !onV && room.key === "bed" && r() < acRate) { const [nx, nz] = out3[v.side], at = v.w / 2 + 0.6; const x = v.x + nx * 0.2 + Math.abs(nz) * at, z = v.z + nz * 0.2 + Math.abs(nx) * at; if (Math.abs(x) < hw + 0.4 && Math.abs(z) < hd + 0.4) cooler(bins, x, y + 0.35, z, v.side); }
      if (tin) ledge(bins, v, y + v.sill - 0.05, v.w + 0.12, 0.08, 0.05, "#6b4c33", K.wood);
    }
    for (const q of verandas) veranda(b, bins, plan, q, y, h, band, metal, cap, r, f === b.storeys - 1, f);
    for (const q of shops) shopFront(b, bins, q.x, y, h, q.w, r, plan.rooms.find((s) => s.id === q.a)!.n! - 1 + (f ? 3 : 0), f, detail);
    if (f === 0 && !shops.length) {
      const door = b.kind === "mosque" ? { x: 0, w: 2.4 } : { x: use === "flats" ? (b.perFloor === 1 ? -hw + 1.5 : 0) : 0, w: 1.3 };
      if (tin && use === "workshop") onWall(S, { side: "s", x: 0, z: hd, w: Math.min(3, w * 0.4) }, y, 2.6, 0.03, "#2a2d2d", K.smooth);
      else { onWall(S, { side: "s", x: door.x, z: hd, w: door.w }, y, b.kind === "mosque" ? 2.7 : 2.2, 0.03, ["#4a3324", "#3e4a40", "#5c2f26"][b.seed % 3], K.wood); ledge(bins, { side: "s", x: door.x, z: hd }, y + 2.5, door.w + 1, 0.9, 0.1, band); }
    }
    if (shops.length || use === "shops") onWall(bins.glass, { side: "s", x: b.perFloor === 1 ? -hw + 1.5 : 0, z: hd, w: 1.2 }, y, 2.3, 0.03, glassInfo(0.4, 1.2, 2.3), G.stair);
  }
  // Brick piers give the tower its upright rhythm
  if (b.kind === "nodirpar") for (let f = 1; f < b.storeys; f++) if (wants(f)) { S.floor = f; const y = floorY(b, f), h = b.floorHeight; for (const x of [-13.75, -9.5, -4.95, 1.2, 7.4, 9.6, 13.75]) for (const z of [-1, 1]) S.box(x, y, z * (hd + 0.11), 0.46, h, 0.22, wall, K.brick, { skip: "tb" }); for (const z of [-9.75, -4.2, 0, 4.2, 9.75]) for (const x of [-1, 1]) S.box(x * (hw + 0.11), y, z, 0.22, h, 0.46, wall, K.brick, { skip: "tb" }); }
  if (!only || only.roof) { for (const k of Object.values(bins)) k.floor = b.storeys; roofOf(b, bins, rnd, detail, wall, wallKind, band); }
  if (!only && detail.fine && !tin && !bare && b.kind !== "nodirpar" && b.kind !== "mosque") {
    // Waste pipes down the back and one side
    S.floor = 0;
    const top = floorY(b, b.storeys);
    for (const x of [-hw * 0.42, hw * 0.42]) S.box(x, 0.2, -hd - 0.07, 0.11, top - 0.2, 0.11, rnd() > 0.5 ? "#c9c7bd" : "#6e4a38", K.smooth, { skip: "nb" });
  }
}

function cooler(bins: Bins, x: number, y: number, z: number, side: Win["side"]) {
  const along = side === "n" || side === "s", [nx, nz] = out3[side];
  bins.solid.box(x, y, z, along ? 0.82 : 0.32, 0.56, along ? 0.32 : 0.82, "#d5d6cf", K.smooth);
  onWall(bins.solid, { side, x: x + nx * 0.165 - (along ? 0.12 : 0), z: z + nz * 0.165 + (along ? 0 : 0.12), w: 0.42 }, y + 0.07, 0.42, 0, "#4b4f4d", K.smooth);
}

function veranda(b: Building, bins: Bins, plan: FloorPlan, q: { x: number; z: number; w: number; d: number; flat?: string; id?: string }, y: number, h: number, band: string, metal: string, cap: number, r: () => number, top: boolean, f: number) {
  const S = bins.solid, s = q.z > 0 ? 1 : -1, zo = s > 0 ? q.z + q.d : q.z, zi = s > 0 ? q.z : q.z + q.d, cx = q.x + q.w / 2, cz = q.z + q.d / 2;
  S.box(cx, y - 0.13, cz, q.w + 0.1, 0.2, q.d + 0.06, band, K.concrete);
  if (top) S.box(cx, y + h - 0.13, cz, q.w + 0.3, 0.13, q.d + 0.25, band, K.concrete);
  const door = plan.doors.find((v) => v.axis === "x" && Math.abs(v.z - zi) < 1e-3 && Math.abs(v.x - cx) < q.w / 2 && (v.a.includes("veranda") || v.b.includes("veranda")));
  if (door) onWall(bins.glass, { side: s > 0 ? "s" : "n", x: door.x, z: zi, w: door.w }, y, 2.1, 0.025, glassInfo(0.3, door.w, 2.1), G.dark);
  const bar = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, kind: number, color: string) => { const l = Math.hypot(x1 - x0, z1 - z0); bins.grille.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], color, kind, { uv: [0, 0, l, y1 - y0] }); };
  const around = (y0: number, y1: number, kind: number, color: string) => { bar(q.x, zo, q.x + q.w, zo, y0, y1, kind, color); bar(q.x, zi, q.x, zo, y0, y1, kind, color); bar(q.x + q.w, zi, q.x + q.w, zo, y0, y1, kind, color); };
  if (b.kind === "nodirpar") {
    // Half of each veranda stands behind a screen of laid bricks, on alternate sides
    const left = (f + (cx > 0 ? 1 : 0)) % 2 === 0, half = q.w * 0.46, x0 = left ? q.x : q.x + q.w - half;
    bar(x0, zo, x0 + half, zo, y, y + h - 0.14, 4, "#a86247");
    bar(x0, zo - s * 0.12, x0 + half, zo - s * 0.12, y, y + h - 0.14, 4, "#7d4634");
    const a = left ? x0 + half : q.x, e = left ? q.x + q.w : x0;
    bar(a, zo, e, zo, y, y + 1.05, 1, "#33393a");
    bar(q.x, zi, q.x, zo, y, y + 1.05, 1, "#33393a"); bar(q.x + q.w, zi, q.x + q.w, zo, y, y + 1.05, 1, "#33393a");
    for (const x of [x0, x0 + half]) S.box(x, y, zo - s * 0.06, 0.2, h - 0.13, 0.24, "#9c5a42", K.brick, { skip: "tb" });
  } else if (cap === 0) { S.box(cx, y, zo, q.w, 0.85, 0.1, b.wall, K.plaster); for (const x of [q.x, q.x + q.w]) S.box(x, y, cz, 0.1, 0.85, q.d, b.wall, K.plaster); if (r() > 0.35) around(y + 0.85, y + h - 0.13, 0, metal); }
  else if (cap === 1) around(y, y + h - 0.13, 0, metal);
  else { around(y, y + 1, 1, metal); S.box(cx, y + 0.98, zo, q.w, 0.05, 0.08, metal, K.smooth); }
  if (r() > 0.62) laundry(bins, q.x + 0.3, q.x + q.w - 0.3, y + 1.75, zo - s * 0.35, r);
}

const cloths = ["#b9483e", "#d9d4c4", "#3f6f8f", "#c79a3b", "#6b8f5f", "#8a4f7d", "#e2dfd6", "#4a4f66", "#cf7a55"];
function laundry(bins: Bins, x0: number, x1: number, y: number, z: number, r: () => number) {
  for (let x = x0; x < x1 - 0.5;) { const w = 0.45 + r() * 0.5, h = 0.6 + r() * 0.65; if (x + w > x1) break; const c = cloths[Math.floor(r() * cloths.length)]; bins.solid.quad([x, y - h, z], [x + w, y - h, z], [x + w, y, z], [x, y, z], c, K.cloth); bins.solid.quad([x + w, y - h, z - 0.01], [x, y - h, z - 0.01], [x, y, z - 0.01], [x + w, y, z - 0.01], c, K.cloth); x += w + 0.08 + r() * 0.2; }
}

/** 40 names in two columns of 20. */
export function signCell(i: number): [number, number, number, number] { const n = ((i % 40) + 40) % 40, c = n % 2, r = Math.floor(n / 2); return [c / 2 + 0.002, 1 - (r + 1) / 20 + 0.001, (c + 1) / 2 - 0.002, 1 - r / 20 - 0.001]; }
function shopFront(b: Building, bins: Bins, x: number, y: number, h: number, w: number, r: () => number, n: number, f: number, detail: Detail) {
  const S = bins.solid, z = b.d / 2, shut = r() < 0.14;
  if (shut) onWall(S, { side: "s", x, z, w }, y, 2.6, 0.04, ["#6f7d80", "#51707a", "#7c6d5a"][Math.floor(r() * 3)], K.shutter);
  else { onWall(bins.glass, { side: "s", x, z, w }, y + 0.12, 2.48, 0.03, glassInfo(r(), w, 2.48), G.shop); S.box(x, y + 2.42, z + 0.1, w, 0.24, 0.2, "#7a8486", K.shutter); if (f === 0 && detail.fine) { stall(S, x + w * 0.26, y, z + 0.42, Math.min(1.15, w * 0.42), r); if (r() < 0.6) S.lathe(x - w * 0.32, y, z + 0.34, [[0, 0.2], [0.25, 0.25], [0.5, 0.2], [0.58, 0.07]], 8, "#b8a27a", K.carpet); else S.cyl(x - w * 0.32, y, z + 0.34, 0.17, 0.72, ["#2f5a78", "#8f3a30", "#5b6a5e"][Math.floor(r() * 3)], K.smooth, 9); } }
  const sh = Math.min(0.78, h - 2.72), cell = signCell(b.shops[n % b.shops.length] + (n % 2 ? 20 : 0));
  bins.sign.quad([x - w / 2 - 0.12, y + 2.7, z + 0.2], [x + w / 2 + 0.12, y + 2.7, z + 0.2], [x + w / 2 + 0.12, y + 2.7 + sh, z + 0.27], [x - w / 2 - 0.12, y + 2.7 + sh, z + 0.27], "#ffffff", 0, { uv: cell });
  S.box(x, y + 2.68, z + 0.1, w + 0.26, sh + 0.04, 0.18, "#5b5e5b", K.smooth, { skip: "s" });
  if (f === 0 && r() > 0.45) { const c = ["#a23f34", "#2f6b62", "#c08a34", "#41618a"][Math.floor(r() * 4)]; S.quad([x - w / 2, y + 2.25, z + 1.35], [x + w / 2, y + 2.25, z + 1.35], [x + w / 2, y + 2.66, z + 0.1], [x - w / 2, y + 2.66, z + 0.1], c, K.cloth); S.quad([x + w / 2, y + 2.24, z + 1.35], [x - w / 2, y + 2.24, z + 1.35], [x - w / 2, y + 2.65, z + 0.1], [x + w / 2, y + 2.65, z + 0.1], c, K.cloth); }
}

function ribbon(b: Building, bins: Bins, y: number, h: number, r: () => number, detail: Detail) {
  for (const s of ["s", "n", "e", "w"] as const) {
    const along = s === "s" || s === "n", len = (along ? b.w : b.d) - 1.2, n = Math.round(len / 2.6);
    for (let i = 0; i < n; i++) { const at = -len / 2 + (len * (i + 0.5)) / n, w = len / n - 0.18, v = { side: s, x: along ? at : (s === "e" ? 1 : -1) * b.w / 2, z: along ? (s === "s" ? 1 : -1) * b.d / 2 : at, w }; onWall(bins.glass, v, y + 0.85, h - 1.35, 0.02, glassInfo(r(), w, h - 1.35), G.office); if (detail.fine && r() < 0.32) cooler(bins, v.x + out3[s][0] * 0.2, y + 0.18, v.z + out3[s][1] * 0.2, s); }
    ledge(bins, { side: s, x: along ? 0 : (s === "e" ? 1 : -1) * b.w / 2, z: along ? (s === "s" ? 1 : -1) * b.d / 2 : 0 }, y + h - 0.46, len + 0.3, 0.55, 0.08, b.trim);
  }
}

function stilts(b: Building, bins: Bins, plan: FloorPlan, y: number, h: number, metal: string, band: string) {
  const S = bins.solid, hw = b.w / 2, hd = b.d / 2, cars = ["#d8d8d2", "#7c1f1f", "#2f3b4a", "#9aa0a2", "#e6e3da"];
  S.quad([-hw, y + 0.02, hd], [hw, y + 0.02, hd], [hw, y + 0.02, -hd], [-hw, y + 0.02, -hd], "#8d8980", K.concrete);
  S.quad([-hw, y + h - 0.02, -hd], [hw, y + h - 0.02, -hd], [hw, y + h - 0.02, hd], [-hw, y + h - 0.02, hd], "#77736b", K.concrete);
  S.quad([-hw, y, -hd + 0.2], [hw, y, -hd + 0.2], [hw, y + h, -hd + 0.2], [-hw, y + h, -hd + 0.2], b.wall, K.plaster, { low: 0.6 });
  S.quad([hw, y, -hd], [-hw, y, -hd], [-hw, y + h, -hd], [hw, y + h, -hd], b.wall, b.brick ? K.brick : K.plaster, { low: 0.72 });
  const xs = Math.round(b.w / 4.4), zs = Math.max(2, Math.round(b.d / 5));
  for (let i = 0; i <= xs; i++) for (let j = 0; j <= zs; j++) S.box(-hw + 0.25 + ((b.w - 0.5) * i) / xs, y, -hd + 0.25 + ((b.d - 0.5) * j) / zs, 0.45, h, 0.45, band, K.concrete, { skip: "tb", low: 0.72 });
  const lobby = plan.rooms.find((q) => q.key === "lobby")!;
  S.box(lobby.x + lobby.w / 2, y, lobby.z + lobby.d / 2 - 0.4, lobby.w - 0.1, h, lobby.d - 0.8, "#cfc7b4", K.plaster, { skip: "tb", low: 0.8 });
  onWall(bins.glass, { side: "s", x: lobby.x + lobby.w / 2, z: lobby.z + lobby.d - 0.8, w: lobby.w - 0.7 }, y, 2.3, 0.02, glassInfo(0.4, lobby.w - 0.7, 2.3), G.stair);
  for (const i of plan.items.filter((q) => q.type === "car")) { const c = cars[Math.abs(Math.round(i.x * 7 + i.z * 3 + b.seed)) % cars.length]; S.box(i.x, y + 0.28, i.z, i.w, 0.55, i.d, c, K.smooth); S.box(i.x, y + 0.83, i.z - 0.15, i.w * 0.88, 0.5, i.d * 0.52, "#20282b", K.smooth); }
  if (b.kind !== "nodirpar") { const gate = 1.7; for (const s of [-1, 1]) bins.grille.quad([s > 0 ? 1.6 : -hw, y, hd], [s > 0 ? hw : -1.6, y, hd], [s > 0 ? hw : -1.6, y + gate, hd], [s > 0 ? 1.6 : -hw, y + gate, hd], metal, 3, { uv: [0, 0, hw - 1.6, gate] }); }
  else S.box(0, y + 3.1, hd + 1.6, 9, 0.2, 3.6, band, K.concrete);
}

function schoolFloor(b: Building, bins: Bins, plan: FloorPlan, y: number, h: number, f: number, wall: string, band: string) {
  const S = bins.solid, hw = b.w / 2, hd = b.d / 2, zi = hd - 2.1;
  for (const [a, e] of [[[-hw, -hd], [-hw, zi]], [[hw, zi], [hw, -hd]], [[hw, -hd], [-hw, -hd]]] as const) S.quad([a[0], y, a[1]], [e[0], y, e[1]], [e[0], y + h, e[1]], [a[0], y + h, a[1]], wall, K.plaster, { low: f ? 0.94 : 0.72 });
  S.quad([-hw, y, zi], [hw, y, zi], [hw, y + h, zi], [-hw, y + h, zi], "#e3dcc6", K.plaster, { low: 0.82 });
  S.quad([-hw, y, zi + 0.02], [hw, y, zi + 0.02], [hw, y + 1.1, zi + 0.02], [-hw, y + 1.1, zi + 0.02], "#4f7a63", K.plaster);
  S.box(0, y - 0.12, 0, b.w + 0.2, 0.2, b.d + 0.2, band, K.concrete);
  S.quad([-hw, y + h - 0.13, -hd], [hw, y + h - 0.13, -hd], [hw, y + h - 0.13, hd], [-hw, y + h - 0.13, hd], "#d9d4c6", K.concrete);
  for (let i = 0; i <= 9; i++) S.box(-hw + 0.2 + ((b.w - 0.4) * i) / 9, y, hd - 0.18, 0.32, h, 0.32, band, K.plaster, { skip: "tb", low: 0.9 });
  if (f) bins.grille.quad([-hw, y, hd - 0.05], [hw, y, hd - 0.05], [hw, y + 1.05, hd - 0.05], [-hw, y + 1.05, hd - 0.05], "#3d5c4d", 1, { uv: [0, 0, b.w, 1.05] });
  for (const q of plan.doors.filter((v) => v.axis === "x" && Math.abs(v.z - zi) < 0.01 && !v.open)) onWall(S, { side: "s", x: q.x, z: zi, w: q.w }, y, 2.1, 0.04, "#5a3a26", K.wood);
  for (const q of plan.rooms.filter((v) => v.key === "class")) { onWall(bins.glass, { side: "s", x: q.x + q.w * 0.4, z: zi, w: 2.2 }, y + 1.15, 1.25, 0.03, glassInfo(0.7, 2.2, 1.25), G.office); }
  for (const v of plan.windows.filter((q) => q.side === "n")) { onWall(bins.glass, v, y + v.sill, v.h, 0.02, glassInfo(0.5, v.w, v.h), G.office); ledge(bins, v, y + v.sill + v.h + 0.05, v.w + 0.3, 0.45, 0.07, band); }
}

/** Slabs, columns, some brickwork, and bamboo in front. */
function shellFloor(b: Building, bins: Bins, f: number, y: number, h: number, r: () => number) {
  const S = bins.solid, hw = b.w / 2, hd = b.d / 2;
  S.box(0, y - 0.16, 0, b.w, 0.22, b.d, "#9c988d", K.concrete);
  S.quad([-hw, y + h - 0.17, -hd], [hw, y + h - 0.17, -hd], [hw, y + h - 0.17, hd], [-hw, y + h - 0.17, hd], "#7d796f", K.concrete);
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) S.box(-hw + 0.25 + ((b.w - 0.5) * i) / 4, y, -hd + 0.25 + ((b.d - 0.5) * j) / 2, 0.42, h - 0.1, 0.42, "#8f8b81", K.concrete, { skip: "tb" });
  if (f < 4) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { if (r() < 0.25 + f * 0.17) continue; const x0 = -hw + 0.3 + ((b.w - 0.6) * i) / 4, x1 = x0 + (b.w - 0.6) / 4, t = f < 3 ? h - 0.2 : 1.2 + r(); const z = s * (hd - 0.12); if (s > 0) S.quad([x0, y, z], [x1, y, z], [x1, y + t, z], [x0, y + t, z], "#a55a40", K.brick, { low: 0.85 }); else S.quad([x1, y, z], [x0, y, z], [x0, y + t, z], [x1, y + t, z], "#a55a40", K.brick, { low: 0.85 }); if (r() > 0.4) onWall(S, { side: s > 0 ? "s" : "n", x: (x0 + x1) / 2, z, w: 1.4 }, y + 0.9, 1.3, 0.02, "#1f1e1c", K.smooth); }
  const g = (x0: number, z0: number, x1: number, z1: number) => { const l = Math.hypot(x1 - x0, z1 - z0); bins.grille.quad([x0, y, z0], [x1, y, z1], [x1, y + h, z1], [x0, y + h, z0], "#a98a54", 2, { uv: [0, f * h, l, (f + 1) * h] }); };
  g(-hw - 0.8, hd + 0.9, hw + 0.8, hd + 0.9); g(hw + 0.9, hd + 0.9, hw + 0.9, -hd - 0.3);
  if (r() > 0.4) S.box(-3 + r() * 6, y + 1.6, hd + 0.5, 4.5, 0.06, 0.7, "#9b7b4a", K.wood);
}

/** Goods set out in front of a shop: slatted crates on a low bench, heaped with something. */
function stall(S: Bins["solid"], x: number, y: number, z: number, w: number, r: () => number) {
  const heaps = ["#b5541e", "#7f9a3c", "#a8321f", "#c9a24a", "#6a4a68", "#d8cfb4"];
  S.box(x, y + 0.3, z, w + 0.06, 0.05, 0.56, "#7b5a3a", K.wood); for (const s of [-1, 1]) S.box(x + s * (w / 2 - 0.06), y, z, 0.07, 0.3, 0.5, "#6a4a30", K.wood);
  const n = w > 0.8 ? 3 : 2, cw = w / n; for (let i = 0; i < n; i++) { const cx = x - w / 2 + cw * (i + 0.5); S.box(cx, y + 0.35, z, cw - 0.04, 0.2, 0.5, "#9a7348", K.wood); S.lathe(cx, y + 0.53, z, [[0, cw * 0.44], [0.07, cw * 0.36], [0.15, 0]], 8, heaps[Math.floor(r() * heaps.length)], K.leaf); }
}
function roofOf(b: Building, bins: Bins, r: () => number, detail: Detail, wall: string, wallKind: number, band: string) {
  const S = bins.solid, hw = b.w / 2, hd = b.d / 2, y = floorY(b, b.storeys);
  if (b.kind === "shed" || b.kind === "tinhouse") {
    const e = 0.55, rise = 1.5, c = b.kind === "shed" ? "#8a7566" : ["#9b5a44", "#8d9494", "#7c8f8b"][b.seed % 3];
    for (const s of [-1, 1]) { const A = [-s * (hw + e), y - 0.2, s * (hd + e)] as const, B = [s * (hw + e), y - 0.2, s * (hd + e)] as const, C = [s * (hw + e), y + rise, 0] as const, D = [-s * (hw + e), y + rise, 0] as const; S.quad(A, B, C, D, c, K.tin); S.quad(B, A, D, C, "#5a5048", K.tin); S.tri([s * hw, y, s * hd], [s * hw, y, -s * hd], [s * hw, y + rise - 0.2, 0], wall, wallKind); }
    return;
  }
  S.quad([-hw, y, hd], [hw, y, hd], [hw, y, -hd], [-hw, y, -hd], b.kind === "construction" ? "#a19c90" : "#a8a093", K.concrete);
  S.box(0, y - 0.13, 0, b.w + 0.2, 0.2, b.d + 0.2, band, K.concrete, { skip: "tb" });
  if (b.kind === "construction") {
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 2; j++) for (const [ox, oz] of [[-0.13, -0.13], [0.13, 0.13], [-0.13, 0.13], [0.13, -0.13]]) S.box(-hw + 0.25 + ((b.w - 0.5) * i) / 4 + ox, y, -hd + 0.25 + ((b.d - 0.5) * j) / 2 + oz, 0.035, 1.3, 0.035, "#7a4a33", K.smooth, { skip: "tb" });
    S.box(3, y, 1, 2.2, 0.6, 1.4, "#a55a40", K.brick); S.box(-4, y, -2, 3.2, 0.25, 1.6, "#9b7b4a", K.wood); return;
  }
  const ph = b.kind === "mosque" ? 0.7 : 0.95, t = 0.14, open = detail.fine && b.seed % 4 === 0;
  for (const s of [-1, 1]) { S.box(0, y, s * (hd - t / 2), b.w, ph, t, b.kind === "nodirpar" ? wall : wall, wallKind); S.box(s * (hw - t / 2), y, 0, t, ph, b.d - 2 * t, wall, wallKind); S.box(0, y + ph, s * (hd - t / 2), b.w + 0.1, 0.07, t + 0.12, band, K.concrete); S.box(s * (hw - t / 2), y + ph, 0, t + 0.12, 0.07, b.d, band, K.concrete); }
  if (b.kind === "mosque") {
    const green = "#7fa08c";
    S.cyl(-1.5, y, -1.6, 4, 1.1, "#e2e4d6", K.plaster, 20); S.dome(-1.5, y + 1.1, -1.6, 3.9, green, 22, 1.08); S.cyl(-1.5, y + 5.2, -1.6, 0.09, 1.1, "#c9a24a", K.smooth, 6); S.dome(-1.5, y + 5.7, -1.6, 0.28, "#c9a24a", 8);
    for (const x of [-hw + 1, hw - 1]) for (const z of [-hd + 1, hd - 1]) { if (x > 0 && z > 0) continue; S.cyl(x, y, z, 0.55, 2.4, "#e2e4d6", K.plaster, 10); S.dome(x, y + 2.4, z, 0.62, green, 10, 1.2); }
    const mx = hw - 1.5, mz = hd - 1.5; let q = y - 6;
    for (const [hh, rr] of [[14, 1.15], [6, 0.95], [3.2, 0.7]] as const) { S.cyl(mx, q, mz, rr, hh, "#e6e7da", K.plaster, 14, rr * 0.92); q += hh; S.cyl(mx, q - 0.2, mz, rr + 0.55, 0.28, green, K.smooth, 14); bins.grille.quad([mx - rr - 0.4, q, mz + rr + 0.4], [mx + rr + 0.4, q, mz + rr + 0.4], [mx + rr + 0.4, q + 0.8, mz + rr + 0.4], [mx - rr - 0.4, q + 0.8, mz + rr + 0.4], "#dfe2d4", 1, { uv: [0, 0, 2 * rr + 0.8, 0.8] }); }
    S.dome(mx, q, mz, 0.72, green, 14, 1.5); S.cyl(mx, q + 1, mz, 0.05, 1, "#c9a24a", K.smooth, 6);
    if (detail.fine) for (let i = 0; i < 16; i++) S.box(-hw + 0.7 + (i * (b.w - 1.4)) / 15, y + ph, hd - 0.07, 0.5, 0.4, 0.14, "#e2e4d6", K.plaster);
    return;
  }
  // Stair room with the water tank above it
  const plan = planOf(b, Math.min(1, b.storeys - 1)), st = plan.rooms.find((q) => q.key === "stair"), sx = st ? st.x + st.w / 2 : 0, sz = st ? st.z + st.d / 2 : 0, sw = st ? st.w + 0.2 : 3, sd = Math.min(st ? st.d : 4, 5);
  const rh = 2.45;
  S.box(sx, y, sz, sw, rh, sd, wall, wallKind, { skip: "tb", low: 0.86 }); S.box(sx, y + rh, sz, sw + 0.5, 0.14, sd + 0.5, band, K.concrete);
  onWall(S, { side: sx > 0 ? "w" : "e", x: sx + (sx > 0 ? -1 : 1) * sw / 2, z: sz, w: 0.9 }, y, 2, 0.03, "#5a4030", K.wood);
  const tank = ["#1f2426", "#1f2426", "#355f86", "#c9c6ba"][b.seed % 4], tr = b.storeys > 6 ? 0.95 : 0.72;
  for (let i = 0; i < (b.storeys > 5 ? 2 : 1); i++) { const tx = sx + (i ? 0.75 : -0.65), tz = sz + (i ? 0.9 : -0.6); S.box(tx, y + rh + 0.14, tz, tr * 1.7, 0.35, tr * 1.7, "#8f8b81", K.concrete); S.lathe(tx, y + rh + 0.49, tz, [[0, tr], [tr * 1.7, tr], [tr * 1.95, tr * 0.7], [tr * 2.05, 0.2], [tr * 2.15, 0]], 14, tank); }
  const side = (Math.abs(sx) > 1 ? -Math.sign(sx) : 1) * hw * 0.5;
  if (["walkup", "shophouse", "oldhouse", "narrow", "brickhouse"].includes(b.kind)) {
    if (r() > 0.4) { const z = -hd * 0.45; for (const x of [side - 2, side + 2]) S.box(x, y, z, 0.06, 2, 0.06, "#6a6a62", K.smooth); laundry(bins, side - 1.9, side + 1.9, y + 1.9, z, r); laundry(bins, side - 1.9, side + 1.9, y + 1.75, z + 1.1, r); }
    // Column rods left standing for a floor that may come later
    if (b.seed % 3 === 0) for (const x of [-hw + 0.3, 0, hw - 0.3]) for (const z of [-hd + 0.3, hd - 0.3]) for (const [ox, oz] of [[-0.1, -0.1], [0.1, 0.1], [-0.1, 0.1], [0.1, -0.1]]) S.box(x + ox, y + ph, z + oz, 0.03, 0.9, 0.03, "#7a4a33", K.smooth, { skip: "tb" });
  }
  if (["apartment", "highrise", "nodirpar", "brickhouse"].includes(b.kind) || r() > 0.6) for (let i = 0; i < (detail.fine ? 9 : 4); i++) { const x = side - 2.6 + r() * 5.2, z = hd - 0.7 - (i % 2) * (r() * 1.4); S.lathe(x, y, z, [[0, 0.2], [0.35, 0.27], [0.36, 0.05]], 7, "#9a5a42", K.plaster); for (let k = 0; k < 4; k++) { const a = r() * 6.3, l = 0.35 + r() * 0.35; S.quad([x, y + 0.3, z], [x + Math.cos(a) * 0.12, y + 0.3, z + Math.sin(a) * 0.12], [x + Math.cos(a) * l, y + 0.55 + r() * 0.6, z + Math.sin(a) * l], [x + Math.cos(a + 0.5) * l * 0.7, y + 0.75 + r() * 0.4, z + Math.sin(a + 0.5) * l * 0.7], "#4f6b3c", K.leaf); } }
  if (b.kind === "office") { bins.sign.quad([-3.6, y + 1.2, hd - 0.2], [3.6, y + 1.2, hd - 0.2], [3.6, y + 2.4, hd - 0.2], [-3.6, y + 2.4, hd - 0.2], "#ffffff", 0, { uv: signCell(b.shops[0] + 20) }); for (const x of [-3, 3]) S.box(x, y, hd - 0.35, 0.1, 2.3, 0.1, "#4b4f4d", K.smooth); for (let i = 0; i < 4; i++) S.box(-hw * 0.55 + i * 1.2, y, -hd * 0.4, 0.9, 1, 0.8, "#c4c6c0", K.smooth); }
  if (b.kind === "highrise" || b.storeys > 8) { S.cyl(sx, y + rh, sz + 1.4, 0.05, 4.5, "#8a8c84", K.smooth, 5); }
  if (open) for (let i = 0; i < 2; i++) S.quad([side - 1.6 + i * 1.7, y + 0.3, 1.2], [side - 0.1 + i * 1.7, y + 0.3, 1.2], [side - 0.1 + i * 1.7, y + 1, -0.1], [side - 1.6 + i * 1.7, y + 1, -0.1], "#1c2a44", K.smooth);
}


