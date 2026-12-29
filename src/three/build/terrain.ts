import * as THREE from "three";
import { buildings, footprint, GHAT, LAND, PAD_RADIUS, pads, riverZ, RIVER_HALF, streets, toWorld, floorUse } from "../city/district";
import { shopNames } from "../city/names";
import { crossings, GROUND } from "../sim/movers";
import { ring } from "../sim/paths";
import { once, seeded, track } from "../world/registry";
import { K, type Bin } from "./bin";

export const BASE_DEPTH = -7;
export const WATER_Y = -2.42;
const W = 2 * LAND.x, D = LAND.z1 - LAND.z0;

/** Streets, pavements, yards and soft contact shade, painted from the plan of the district. */
export const groundMap = (px: number) => once(`ground-${px}`, () => {
  const cv = document.createElement("canvas"); cv.width = px; cv.height = Math.round((px * D) / W);
  const c = cv.getContext("2d")!, s = px / W, r = seeded(55);
  c.scale(s, s); c.translate(LAND.x, -LAND.z0);
  c.fillStyle = "#8f8168"; c.fillRect(-LAND.x, LAND.z0, W, D);
  const blot = (n: number, cols: string[], min: number, max: number, a: number, ok: (x: number, z: number) => boolean = () => true) => { for (let i = 0; i < n; i++) { const x = -LAND.x + r() * W, z = LAND.z0 + r() * D; if (!ok(x, z)) continue; c.globalAlpha = a * (0.4 + r() * 0.6); c.fillStyle = cols[Math.floor(r() * cols.length)]; c.beginPath(); c.ellipse(x, z, min + r() * (max - min), (min + r() * (max - min)) * 0.7, r() * 3, 0, 6.3); c.fill(); } c.globalAlpha = 1; };
  blot(900, ["#9d9077", "#7c7059", "#6f7a4c", "#7f8a58", "#a3967c"], 1, 6, 0.32);
  blot(1500, ["#66743f", "#78834c", "#5b683b"], 0.6, 3.4, 0.4, (x, z) => z > riverZ(x) || Math.abs(x) > 104 || z < -96);
  // Roads
  for (const q of streets) { const [x, z, w, d] = q.axis === "x" ? [q.from, q.at - q.half, q.to - q.from, 2 * q.half] : [q.at - q.half, q.from, 2 * q.half, q.to - q.from]; c.fillStyle = "#565550"; c.fillRect(x, z, w, d); }
  c.save(); c.beginPath(); for (const q of streets) { if (q.axis === "x") c.rect(q.from, q.at - q.half, q.to - q.from, 2 * q.half); else c.rect(q.at - q.half, q.from, 2 * q.half, q.to - q.from); } c.clip();
  blot(1500, ["#4a4944", "#666359", "#706a5c", "#3f3e3a"], 0.4, 3.4, 0.3); blot(260, ["#35342f", "#7d745f"], 0.4, 1.6, 0.4);
  c.lineWidth = 0.09; c.strokeStyle = "rgba(40,39,36,.7)"; for (let i = 0; i < 90; i++) { let x = -92 + r() * 182, z = -72 + r() * 117; c.beginPath(); c.moveTo(x, z); for (let k = 0; k < 6; k++) { x += r() * 2 - 1; z += r() * 2 - 1; c.lineTo(x, z); } c.stroke(); }
  // Dust gathers along the kerbs
  c.fillStyle = "rgba(150,134,104,.36)"; for (const q of streets) for (const k of [-1, 1]) { const o = q.at + k * (q.half - 0.35); if (q.axis === "x") c.fillRect(q.from, o - 0.35, q.to - q.from, 0.7); else c.fillRect(o - 0.35, q.from, 0.7, q.to - q.from); }
  c.restore();
  // Worn centre lines and crossings
  c.fillStyle = "rgba(222,216,196,.62)"; for (const q of streets) for (let a = q.from + 3; a < q.to - 3; a += 5.2) { if (streets.some((o) => o.axis !== q.axis && Math.abs(a - o.at) < o.half + 2.4) || r() < 0.12) continue; if (q.axis === "x") c.fillRect(a, q.at - 0.07, 2.3, 0.14); else c.fillRect(q.at - 0.07, a, 0.14, 2.3); }
  for (const q of crossings) for (let k = -3.6; k <= 3.6; k += 0.95) { c.globalAlpha = 0.5 + r() * 0.35; if (q.axis === "z") { const h = streets.find((v) => v.axis === "x" && v.at === q.z)!.half; const n = (k / 3.6) * (h - 0.6); c.fillRect(q.x - 1.4, q.z + n - 0.24, 2.8, 0.46); } else { const h = streets.find((v) => v.axis === "z" && v.at === q.x)!.half; const n = (k / 3.6) * (h - 0.6); c.fillRect(q.x + n - 0.24, q.z - 1.4, 0.46, 2.8); } } c.globalAlpha = 1;
  // Blocks: paving slabs round the edge, bare ground inside
  const pad = (x: number, z: number, w: number, d: number, inset: number) => { c.beginPath(); c.roundRect(x + inset, z + inset, w - 2 * inset, d - 2 * inset, Math.max(0.2, PAD_RADIUS - inset)); };
  for (const p of pads) {
    pad(p.x, p.z, p.w, p.d, 0); c.fillStyle = "#a39a8a"; c.fill(); c.save(); c.clip(); c.lineWidth = 0.05; c.strokeStyle = "rgba(70,64,54,.42)"; c.beginPath(); for (let x = p.x; x < p.x + p.w; x += 0.6) { c.moveTo(x, p.z); c.lineTo(x, p.z + p.d); } for (let z = p.z; z < p.z + p.d; z += 0.6) { c.moveTo(p.x, z); c.lineTo(p.x + p.w, z); } c.stroke();
    blot(500, ["#8d8474", "#b5ac9a", "#786f5f"], 0.3, 1.8, 0.28); c.restore();
    pad(p.x, p.z, p.w, p.d, 2.5); c.fillStyle = p.id === "c" ? "#a8735a" : "#978a70"; c.fill(); c.save(); c.clip();
    if (p.id === "c") {
      // Forecourt of the tower: a brick drive to the gate, lawns with worn edges and a walking loop on each side
      c.lineWidth = 0.045; c.strokeStyle = "rgba(92,54,40,.42)"; c.beginPath(); for (let x = p.x; x < p.x + p.w; x += 0.45) { c.moveTo(x, p.z); c.lineTo(x, p.z + p.d); } for (let z = p.z; z < p.z + p.d; z += 0.45) { c.moveTo(p.x, z); c.lineTo(p.x + p.w, z); } c.stroke();
      blot(2400, ["#96624b", "#b88368", "#8a5a46", "#a99077"], 0.3, 2.2, 0.26);
      for (const k of [-1, 1]) {
        c.fillStyle = "#6c7346"; c.beginPath(); c.roundRect(k > 0 ? 5.6 : -26, 13.4, 20.4, 20.8, 1.2); c.fill(); c.fillRect(k > 0 ? 17 : -26, -23, 9, 40);
        c.strokeStyle = "#b9ab8e"; c.lineWidth = 1.5; c.beginPath(); c.ellipse(k * 14.6, 23.6, 6.6, 6.8, 0, 0, 6.3); c.stroke(); c.beginPath(); c.moveTo(k * 4.5, 23.6); c.lineTo(k * 8, 23.6); c.stroke();
        c.fillStyle = "#7a5a3e"; c.beginPath(); c.ellipse(k * 14.6, 23.6, 1.9, 1.9, 0, 0, 6.3); c.fill();
      }
      blot(5200, ["#5f6c3a", "#7d8850", "#8d8a5e", "#566333"], 0.25, 1.5, 0.34, (x, z) => (Math.abs(x) > 6 && Math.abs(x) < 26 && z > 13.6 && z < 34 && Math.abs(Math.hypot(Math.abs(x) - 14.6, z - 23.6) - 6.7) > 1) || (Math.abs(x) > 17 && Math.abs(x) < 26 && z > -23 && z < 17));
      blot(260, ["#a3453a", "#c9a03e", "#d9d0c0", "#94496b"], 0.05, 0.14, 0.95, (x, z) => Math.hypot(Math.abs(x) - 14.6, z - 23.6) < 1.8);
    }
    else blot(2600, ["#87795f", "#a5987d", "#6f7a4c", "#75694f"], 0.4, 2.4, 0.3); c.restore();
  }
  // School yard and lanes to doors
  c.fillStyle = "#a98f6c"; c.fillRect(-79, 25.5, 37, 9); blot(2600, ["#9a8160", "#b89e7a"], 0.4, 2, 0.3, (x, z) => x > -79 && x < -42 && z > 25.5 && z < 34.5);
  for (const b of buildings) if (b.index) { const [x, z] = toWorld(b, 0, b.d / 2 + 1.4); c.fillStyle = "rgba(160,150,130,.55)"; const side = b.turn % 2; c.fillRect(x - (side ? 1.4 : b.w * 0.36), z - (side ? b.w * 0.36 : 1.4), side ? 2.8 : b.w * 0.72, side ? b.w * 0.72 : 2.8); }
  // Soft shade where buildings meet the ground
  for (const [g, a] of [[3.6, 0.05], [2.6, 0.06], [1.8, 0.07], [1.1, 0.09], [0.55, 0.12], [0.15, 0.2]] as const) { c.fillStyle = `rgba(24,21,17,${a})`; for (const b of buildings) { const f = footprint(b, g); c.beginPath(); c.roundRect(f.x, f.z, f.w, f.d, g + 0.05); c.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
  return track(t);
});

/** Flat ground with the river left out, in strips. */
export const groundGeometry = () => once("ground-geometry", () => {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const v = (x: number, y: number, z: number) => { pos.push(x, y, z); nor.push(0, 1, 0); uv.push((x + LAND.x) / W, (z - LAND.z0) / D); return pos.length / 3 - 1; };
  const n = 130;
  for (let i = 0; i < n; i++) { const a = -LAND.x + (W * i) / n, b = -LAND.x + (W * (i + 1)) / n; for (const north of [true, false]) { const ea = riverZ(a) + (north ? -RIVER_HALF : RIVER_HALF), eb = riverZ(b) + (north ? -RIVER_HALF : RIVER_HALF); const far = north ? LAND.z0 : LAND.z1; const q = north ? [v(a, 0, ea), v(b, 0, eb), v(b, 0, far), v(a, 0, far)] : [v(a, 0, far), v(b, 0, far), v(b, 0, eb), v(a, 0, ea)]; idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  for (const p of pads) { const o = ring(p, 0, PAD_RADIUS, true, 1.5), k = v(p.x + p.w / 2, GROUND, p.z + p.d / 2), f = o.map(([x, z]) => v(x, GROUND, z)); for (let i = 0; i < f.length; i++) idx.push(k, f[i], f[(i + 1) % f.length]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return track(g);
});

export interface Pole { x: number; z: number; lamp: [number, number] | null }
/** Power poles stand at the kerb. Every other one carries a street light. */
export const poles = () => once("poles", () => {
  const lines: Pole[][] = [];
  for (const q of streets) for (const k of q.axis === "x" && q.at === -30 ? [-1, 1] : [q.at > 0 ? 1 : -1]) {
    const run: Pole[] = [], at = q.at + k * (q.half - 0.12 + 0.35); let i = 0;
    for (let a = q.from + 8; a < q.to - 2; a += 22.5) { let p = a; for (const o of streets) if (o.axis !== q.axis && Math.abs(p - o.at) < o.half + 1.4) p = o.at + (o.half + 1.7) * (p >= o.at ? 1 : -1); const [x, z] = q.axis === "x" ? [p, at] : [at, p]; run.push({ x, z, lamp: i % 2 === (k > 0 ? 0 : 1) || q.half < 5 ? (q.axis === "x" ? [x, z - k * 1.7] : [x - k * 1.7, z]) : null }); i++; }
    lines.push(run);
  }
  return lines;
});

/** Kerbs, river walls, steps, the cut edge of the model, poles, walls and small street things. */
export function buildGroundworks(S: Bin, R: Bin, fine: boolean): number[] {
  for (const k of [S, R]) { k.building = -1; k.floor = 0; k.place(0, 0); }
  const r = seeded(404);
  for (const p of pads) { const o = ring(p, 0, PAD_RADIUS, true, fine ? 1 : 2.4); for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length]; S.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], GROUND, b[1]], [a[0], GROUND, a[1]], Math.floor(i / 2) % 2 ? "#b8b09d" : "#a59d8b", K.concrete); } }
  const n = 104, soil = ["#7d6a50", "#695540", "#5a4a3a", "#4a4036"], cuts = [0, -0.7, -2.6, -4.6, BASE_DEPTH];
  for (let i = 0; i < n; i++) {
    const a = -LAND.x + (W * i) / n, b = -LAND.x + (W * (i + 1)) / n, ghat = Math.abs((a + b) / 2 - GHAT.x) < GHAT.w / 2;
    const na = riverZ(a) - RIVER_HALF, nb = riverZ(b) - RIVER_HALF, sa = riverZ(a) + RIVER_HALF, sb = riverZ(b) + RIVER_HALF;
    // Town side: a sloping wall of concrete blocks. Far side: a mud bank.
    if (!ghat) { S.quad([a, -3.4, na + 2.1], [b, -3.4, nb + 2.1], [b, 0.02, nb], [a, 0.02, na], "#9c968a", K.concrete, { low: 0.62 }); S.box((a + b) / 2, 0, (na + nb) / 2 - 0.12, b - a + 0.02, 0.42, 0.24, "#b5ae9f", K.concrete, { turn: -Math.atan2(nb - na, b - a) }); }
    S.quad([b, -3.4, sb - 3], [a, -3.4, sa - 3], [a, 0.02, sa], [b, 0.02, sb], "#77684f", K.plaster, { low: 0.55 });
    for (let k = 0; k < 4; k++) { const wob = (x: number, q: number) => (q === 0 || q === 4 ? 0 : 0.35 * Math.sin(x * 0.11 + q * 2) + 0.2 * Math.sin(x * 0.31 + q)); S.quad([a, cuts[k + 1] + wob(a, k + 1), LAND.z1], [b, cuts[k + 1] + wob(b, k + 1), LAND.z1], [b, cuts[k] + wob(b, k), LAND.z1], [a, cuts[k] + wob(a, k), LAND.z1], soil[k], K.plaster); S.quad([b, cuts[k + 1] + wob(b, k + 1), LAND.z0], [a, cuts[k + 1] + wob(a, k + 1), LAND.z0], [a, cuts[k] + wob(a, k), LAND.z0], [b, cuts[k] + wob(b, k), LAND.z0], soil[k], K.plaster); }
  }
  for (const x of [-LAND.x, LAND.x]) { const zn = riverZ(x) - RIVER_HALF, zs = riverZ(x) + RIVER_HALF; for (let k = 0; k < 4; k++) for (const [z0, z1] of [[LAND.z0, zn], [zs, LAND.z1], ...(k >= 2 ? [[zn, zs]] : [])]) { const f = [[x, cuts[k + 1], z0], [x, cuts[k + 1], z1], [x, cuts[k], z1], [x, cuts[k], z0]] as const; if (x < 0) S.quad(f[0], f[1], f[2], f[3], soil[k], K.plaster); else S.quad(f[1], f[0], f[3], f[2], soil[k], K.plaster); } }
  S.quad([-LAND.x, -3.42, 90], [LAND.x, -3.42, 90], [LAND.x, -3.42, 40], [-LAND.x, -3.42, 40], "#3d4a40", K.plaster);
  // River steps
  const g0 = riverZ(0) - RIVER_HALF;
  for (let i = 0; i < 17; i++) S.box(GHAT.x, GROUND - 0.2 * (i + 1) - 0.5, g0 - 0.4 + (i + 0.5) * 0.42, GHAT.w, 0.7, 0.44, i % 2 ? "#a9654c" : "#b17056", K.brick, { skip: "b" });
  for (const s of [-1, 1]) { S.box(s * (GHAT.w / 2 + 0.45), -3.4, g0 + 2.6, 0.9, 4.3, 6.8, "#b5ae9f", K.concrete); S.box(s * (GHAT.w / 2 + 0.45), 0.9, g0 + 2.6, 1.1, 0.12, 7, "#c9c2b2", K.concrete); S.box(s * (GHAT.w / 2 + 0.45), 1.02, g0 + 5.6, 0.5, 1.6, 0.5, "#b5ae9f", K.concrete); S.lathe(s * (GHAT.w / 2 + 0.45), 2.62, g0 + 5.6, [[0, 0.24], [0.4, 0.24], [0.5, 0]], 10, "#f0dcae", K.lamp); }
  S.box(0, 0.02, g0 - 3.2, GHAT.w, GROUND - 0.02, 5.6, "#a9654c", K.brick);

  const cables: number[] = [], rope = (a: number[], b: number[], sag: number) => { const k = fine ? 9 : 5; for (let i = 0; i < k; i++) for (const t of [i / k, (i + 1) / k]) cables.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t); };
  for (const run of poles()) {
    for (const [i, p] of run.entries()) {
      S.box(p.x, 0, p.z, 0.26, 8.4, 0.26, "#a29d91", K.concrete, { low: 0.7 }); S.box(p.x, 7.7, p.z, 0.12, 0.12, 1.7, "#6a4f38", K.wood); S.box(p.x, 7.1, p.z, 1.3, 0.1, 0.1, "#6a4f38", K.wood);
      if (i % 3 === 1) { S.cyl(p.x + 0.42, 5.4, p.z, 0.3, 0.9, "#5f6b68", K.smooth, 9); S.cyl(p.x - 0.42, 5.4, p.z, 0.3, 0.9, "#5f6b68", K.smooth, 9); }
      if (p.lamp) { S.bar([p.x, 6.4, p.z], [p.lamp[0], 6.9, p.lamp[1]], 0.035, "#7d8283"); S.box(p.lamp[0], 6.78, p.lamp[1], 0.34, 0.1, 0.34, "#6b7071"); S.box(p.lamp[0], 6.73, p.lamp[1], 0.28, 0.05, 0.28, "#ffd9a0", K.lamp); }
      const q = run[i + 1]; if (!q) continue;
      for (const [oy, oz, sag] of [[7.82, 0.75, 0.75], [7.82, -0.75, 0.8], [7.82, 0.2, 0.95], [7.2, 0.4, 1.0], [5.9, 0.15, 1.05], [5.8, 0.17, 1.3], [5.72, 0.13, 1.16], [5.6, 0.16, 1.5]]) rope([p.x, oy, p.z + oz], [q.x, oy, q.z + oz], sag * (0.85 + r() * 0.35));
      for (let k = 0; k < (fine ? 5 : 2); k++) { const a = r() * 6.3, d = 0.3 + r() * 0.4; rope([p.x, 5.8, p.z], [p.x + Math.cos(a) * d, 5.5 - r() * 0.5, p.z + Math.sin(a) * d], 0.5); }
    }
  }
  // Service wires from the poles to nearby houses
  for (const b of buildings) { if (b.index === 0 || b.kind === "construction") continue; const [x, z] = toWorld(b, b.w * 0.32, b.d / 2); let best: Pole | null = null, d = 26; for (const p of poles().flat()) { const q = Math.hypot(p.x - x, p.z - z); if (q < d) { d = q; best = p; } } if (best) for (let k = 0; k < 3; k++) rope([best.x, 5.9 - k * 0.12, best.z], [x, Math.min(4.6, b.storeys * 3 - 0.4) - k * 0.14, z], 0.5 + k * 0.22); }

  // Compound walls, school fence, tea stalls, carts and heaps
  R.quad([-79, GROUND, 34.2], [-62.5, GROUND, 34.2], [-62.5, GROUND + 1.6, 34.2], [-79, GROUND + 1.6, 34.2], "#4d6b58", 3, { uv: [0, 0, 16.5, 1.6] }); R.quad([-58.5, GROUND, 34.2], [-42, GROUND, 34.2], [-42, GROUND + 1.6, 34.2], [-58.5, GROUND + 1.6, 34.2], "#4d6b58", 3, { uv: [0, 0, 16.5, 1.6] });
  for (const x of [-79, -62.5, -58.5, -42]) S.box(x, GROUND, 34.2, 0.4, 2, 0.4, "#c98f6a", K.plaster);
  S.cyl(-60.5, GROUND, 30, 0.05, 8, "#c9c6ba", K.smooth, 6); S.quad([-60.5, 7.1, 30], [-58.9, 7.1, 30], [-58.9, 8.05, 30], [-60.5, 8.05, 30], "#1f6a48", K.cloth); S.quad([-58.9, 7.1, 29.99], [-60.5, 7.1, 29.99], [-60.5, 8.05, 29.99], [-58.9, 8.05, 29.99], "#1f6a48", K.cloth);
  for (const [x, z, t] of [[26.1, -22.6, 1], [39.8, 35, 0], [-40, 36, 1], [-26, -37.4, 1], [15, 47.5, 0], [-18, 48.2, 0]]) { S.box(x, GROUND, z, t ? 1.6 : 2.4, 0.9, t ? 2.4 : 1.6, ["#4f7f8c", "#8c4a3c", "#5f7a48"][Math.abs(Math.round(x)) % 3], K.wood); for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * (t ? 0.75 : 1.15), GROUND, z + b * (t ? 1.15 : 0.75), 0.05, 2.15, 0.05, "#6a4f38", K.wood); S.box(x, GROUND + 2.15, z, t ? 2.2 : 3, 0.07, t ? 3 : 2.2, "#8d9494", K.tin); S.box(x, GROUND + 0.95, z, 0.5, 0.3, 0.3, "#c9cdcd"); S.box(x + (t ? 1.6 : 0), GROUND + 0.38, z + (t ? 0 : 1.6), t ? 0.3 : 1.9, 0.05, t ? 1.9 : 0.3, "#8a6540", K.wood); S.box(x, GROUND + 2.0, z, 0.1, 0.12, 0.1, "#ffe2a8", K.lamp); }
  forecourt(S, R, fine);
  S.lathe(75, 0, -66.6, [[0, 1.5], [0.5, 0.9], [1, 0.2], [1.1, 0]], 10, "#b09a72", K.plaster); S.lathe(72.4, 0, -66.4, [[0, 1.1], [0.6, 0.3], [0.7, 0]], 9, "#8f8b81", K.concrete);
  if (fine) for (const b of buildings) if (b.index && floorUse(b, 0) !== "shops" && b.kind !== "construction" && b.index % 2) { const [cx, cz] = [b.w / 2 + 0.55, b.d / 2 + 0.55]; for (const s of [-1, 1]) { const [x0, z0] = toWorld(b, s * 1.4, cz), [x1, z1] = toWorld(b, s * cx, cz); S.box((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.max(0.14, Math.abs(x1 - x0)), 1.35, Math.max(0.14, Math.abs(z1 - z0)), b.trim, K.plaster); } }
  return cables;
}

/** Boundary wall, gate, seats, beds and play things in front of the tower. */
function forecourt(S: Bin, R: Bin, fine: boolean) {
  const y = GROUND, iron = "#3c4744";
  const wall = (x0: number, z0: number, x1: number, z1: number) => { const l = Math.hypot(x1 - x0, z1 - z0), along = z0 === z1, n = Math.max(1, Math.round(l / 3.4)); S.box((x0 + x1) / 2, y, (z0 + z1) / 2, along ? l : 0.2, 0.62, along ? 0.2 : l, "#9b5842", K.brick); S.box((x0 + x1) / 2, y + 0.62, (z0 + z1) / 2, along ? l : 0.28, 0.07, along ? 0.28 : l, "#cfc7b6", K.concrete); R.quad([x0, y + 0.69, z0], [x1, y + 0.69, z1], [x1, y + 1.65, z1], [x0, y + 1.65, z0], iron, 3, { uv: [0, 0, l, 0.96] }); for (let i = 0; i <= n; i++) { const t = i / n; S.box(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, 0.3, 1.75, 0.3, "#9b5842", K.brick); S.box(x0 + (x1 - x0) * t, y + 1.75, z0 + (z1 - z0) * t, 0.4, 0.08, 0.4, "#cfc7b6", K.concrete); } };
  for (const s of [-1, 1]) {
    wall(s * 4.6, 34.3, s * 25.9, 34.3); wall(s * 25.9, 34.3, s * 25.9, 13);
    S.box(s * 4.3, y, 34.3, 0.62, 2.9, 0.62, "#9b5842", K.brick); S.box(s * 4.3, y + 2.9, 34.3, 0.8, 0.14, 0.8, "#cfc7b6", K.concrete); S.lathe(s * 4.3, y + 3.04, 34.3, [[0, 0.2], [0.34, 0.2], [0.44, 0]], 10, "#ffe2b0", K.lamp);
    // Open leaf of the gate, folded back along the drive
    R.quad([s * 4.0, y + 0.1, 33.9], [s * 4.0, y + 0.1, 30.4], [s * 4.0, y + 1.9, 30.4], [s * 4.0, y + 1.9, 33.9], iron, 1, { uv: [0, 0, 3.5, 1.8] });
    for (const z of [15.4, 21, 26.6]) { S.cyl(s * 5.1, y, z, 0.05, 3.1, iron, K.smooth, 7); S.lathe(s * 5.1, y + 3.1, z, [[0, 0.07], [0.06, 0.17], [0.3, 0.17], [0.38, 0]], 9, "#ffe2b0", K.lamp); }
    for (let i = 0; i < 6; i++) { const z = 14.2 + i * 2.75; S.box(s * 5.15, y, z + 0.9, 0.42, 0.34, 1.5, "#8d5b45", K.brick); S.box(s * 5.15, y + 0.34, z + 0.9, 0.34, 0.26 + (i % 3) * 0.07, 1.4, ["#4f6338", "#5d6f3c", "#58683f"][i % 3], K.leaf); }
    for (const [dx, dz, t] of [[-5.2, 0, 1], [5.2, 0.4, 1], [0, -5.2, 0], [0.5, 5.4, 0]] as const) { const x = s * 14.6 + dx, z = 23.6 + dz; S.box(x, y + 0.38, z, t ? 0.42 : 1.6, 0.05, t ? 1.6 : 0.42, "#8a5f3e", K.wood); S.box(x + (t ? Math.sign(dx) * 0.2 : 0), y + 0.55, z + (t ? 0 : Math.sign(dz) * 0.2), t ? 0.05 : 1.6, 0.3, t ? 1.6 : 0.05, "#8a5f3e", K.wood); for (const k of [-1, 1]) S.box(x + (t ? 0 : k * 0.65), y, z + (t ? k * 0.65 : 0), 0.08, 0.38, 0.08, iron); }
    S.cyl(s * 14.6, y, 23.6, 2.0, 0.28, "#9b5842", K.brick, 18); S.lathe(s * 14.6, y + 0.28, 23.6, [[0, 1.8], [0.18, 1.5], [0.3, 0]], 16, "#5f6c3a", K.leaf);
  }
  // Guard hut
  S.box(6.6, y, 32.2, 1.9, 2.3, 1.9, "#c8b48e", K.plaster); S.box(6.6, y + 2.3, 32.2, 2.5, 0.12, 2.5, "#a59d8b", K.concrete); S.box(5.64, y + 1.05, 32.2, 0.04, 0.8, 1.1, "#24302f");
  if (!fine) return;
  // Swing and slide on the east lawn
  for (const x of [20.4, 23.4]) for (const k of [-1, 1]) S.bar([x, y, 17 + k * 0.9], [x, y + 2.3, 17], 0.045, "#a8443a"); S.bar([20.4, y + 2.3, 17], [23.4, y + 2.3, 17], 0.05, "#a8443a"); for (const x of [21.3, 22.5]) { for (const k of [-0.2, 0.2]) S.bar([x + k, y + 2.3, 17], [x + k, y + 0.5, 17.2], 0.012, "#2b2f30"); S.box(x, y + 0.45, 17.2, 0.5, 0.05, 0.22, "#2e5d73"); }
  for (const k of [-0.3, 0.3]) { S.bar([22 + k, y, 27.4], [22 + k, y + 1.7, 28.2], 0.03, "#d0a03a"); S.bar([22 + k, y + 1.7, 28.2], [22 + k, y + 0.25, 31], 0.03, "#d0a03a"); } S.quad([21.7, y + 0.25, 31], [22.3, y + 0.25, 31], [22.3, y + 1.7, 28.2], [21.7, y + 1.7, 28.2], "#3f7f86", K.smooth); for (let i = 1; i < 6; i++) S.bar([21.7, y + i * 0.28, 27.4 + i * 0.13], [22.3, y + i * 0.28, 27.4 + i * 0.13], 0.02, "#d0a03a");
}

/** Shop signs, painted on one sheet once the letterforms have loaded. */
export const signSheet = () => once("sign-sheet", () => {
  const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 1920;
  const c = cv.getContext("2d")!, t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const looks: [string, string][] = [["#1f5f4a", "#f5efda"], ["#a8321f", "#fbe9b0"], ["#f0e6c8", "#8f1f1a"], ["#1d3f72", "#f6f2e2"], ["#d8a92f", "#30231a"], ["#5a2346", "#f7e3c0"], ["#e8ebe6", "#1d5a3a"], ["#2c2c2a", "#f0c75a"], ["#0f6a73", "#ffffff"], ["#b5541e", "#fff3d6"]];
  const paint = () => {
    for (let i = 0; i < 40; i++) {
      const [bg, fg] = looks[(i * 7 + (i >> 2)) % looks.length], [en, bn] = i < 20 ? shopNames[i] : shopNames[(i * 3 + 1) % 20], x = (i % 2) * 512, y = Math.floor(i / 2) * 96;
      c.fillStyle = bg; c.fillRect(x, y, 512, 96); c.fillStyle = "rgba(255,255,255,.07)"; c.fillRect(x, y, 512, 30); c.strokeStyle = fg; c.globalAlpha = 0.6; c.lineWidth = 3; c.strokeRect(x + 7, y + 7, 498, 82); c.globalAlpha = 1;
      c.fillStyle = fg; c.textAlign = "center"; c.textBaseline = "middle"; c.font = '700 50px "Anek Bangla Variable", "Noto Sans Bengali Variable", sans-serif'; c.fillText(bn, x + 256, y + (i % 3 ? 41 : 50), 470); if (i % 3) { c.font = '600 20px "Anek Latin Variable", sans-serif'; c.fillText(en, x + 256, y + 74, 440); }
      c.fillStyle = "rgba(70,52,34,.16)"; for (let k = 0; k < 6; k++) c.fillRect(x + ((i * 97 + k * 83) % 500), y, 3 + (k % 3) * 4, 96);
    }
    t.needsUpdate = true;
  };
  paint();
  document.fonts?.load('700 50px "Anek Bangla Variable"', "দোকান").then(paint, () => {});
  return track(t);
});
