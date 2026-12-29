import * as THREE from "three";
import { buildings, footprint, GHAT, LAND, pads, RING, riverZ, RIVER_HALF, streets, toWorld } from "../city/district";
import { GROUND } from "../sim/movers";
import { once, seeded, track } from "../world/registry";

export type Species = "mango" | "flame" | "coconut" | "banana" | "shrub";
const CELL = 256, N = 4;
/** Leaves painted once on a sheet. Trees are built from cards that show pieces of it. */
export const leafSheet = () => once("leaf-sheet", () => {
  const cv = document.createElement("canvas"); cv.width = cv.height = CELL * N;
  const c = cv.getContext("2d")!, r = seeded(77);
  const cell = (i: number, draw: () => void) => { c.save(); c.beginPath(); c.rect((i % N) * CELL, Math.floor(i / N) * CELL, CELL, CELL); c.clip(); c.translate((i % N) * CELL + CELL / 2, Math.floor(i / N) * CELL + CELL / 2); draw(); c.restore(); };
  const leaf = (x: number, y: number, a: number, l: number, w: number, col: string) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.4, -w, l, 0); c.quadraticCurveTo(l * 0.4, w, 0, 0); c.fill(); c.strokeStyle = "rgba(225,230,170,.35)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(l * 0.9, 0); c.stroke(); c.restore(); };
  const green = (h: number, s: number, l: number) => `hsl(${h + r() * 16 - 8} ${s + r() * 12}% ${l + r() * 13 - 5}%)`;
  const cluster = (n: number, len: number, wid: number, col: () => string) => { const spots = Array.from({ length: n }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 104; return [Math.cos(a) * d, Math.sin(a) * d]; }); spots.sort((p, q) => Math.hypot(q[0], q[1]) - Math.hypot(p[0], p[1])); for (const [x, y] of spots) leaf(x, y, Math.atan2(y, x) + (r() - 0.5) * 2, len * (0.7 + r() * 0.6), wid * (0.7 + r() * 0.6), col()); };
  cell(0, () => cluster(250, 34, 9, () => green(88, 34, 27)));
  cell(1, () => { for (let i = 0; i < 44; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 76, x = Math.cos(a) * d, y = Math.sin(a) * d, b = r() * 6.283; for (let k = 0; k < 15; k++) for (const s of [-1, 1]) leaf(x + Math.cos(b) * k * 3.6, y + Math.sin(b) * k * 3.6, b + s * 1.15, 12, 3, green(92, 36, 34)); } });
  cell(2, () => { cluster(70, 20, 6, () => green(90, 34, 32)); cluster(230, 17, 9, () => `hsl(${6 + r() * 12} ${58 + r() * 14}% ${37 + r() * 13}%)`); });
  // Coconut frond along the cell, stem at the left
  cell(3, () => { c.strokeStyle = "#8a8a4c"; c.lineWidth = 5; c.beginPath(); c.moveTo(-126, 0); c.lineTo(122, 0); c.stroke(); for (let i = 0; i < 46; i++) { const t = i / 46, x = -112 + t * 232, l = 118 * Math.sin(Math.PI * (0.16 + t * 0.8)) ** 0.7; for (const s of [-1, 1]) leaf(x, 0, s * (1.12 - t * 0.7), l, 4.2, green(82, 30, 27)); } });
  cell(4, () => { c.fillStyle = "hsl(86 38% 36%)"; c.beginPath(); c.ellipse(0, 0, 124, 48, 0, 0, 6.283); c.fill(); for (let i = -60; i < 60; i++) { c.strokeStyle = `rgba(${r() > 0.5 ? "200,220,140" : "40,70,30"},.22)`; c.lineWidth = 1.5; c.beginPath(); c.moveTo(i * 2, 0); c.lineTo(i * 2 + 12, i % 2 ? 50 : -50); c.stroke(); } c.strokeStyle = "#c2cb86"; c.lineWidth = 6; c.beginPath(); c.moveTo(-124, 0); c.lineTo(118, 0); c.stroke(); c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 9; i++) { const x = -90 + r() * 190, s = r() > 0.5 ? 1 : -1; c.beginPath(); c.moveTo(x, s * 8); c.lineTo(x + 16, s * 56); c.lineTo(x + 21, s * 56); c.fill(); } });
  cell(5, () => { c.fillStyle = "#6d5b48"; c.fillRect(-128, -128, 256, 256); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > 0.5 ? "150,132,108" : "44,34,26"},.4)`; c.fillRect(-128 + r() * 256, -128 + r() * 256, 2 + r() * 3, 8 + r() * 26); } });
  cell(6, () => cluster(300, 20, 8, () => green(84, 30, 29)));
  cell(7, () => cluster(260, 27, 7, () => green(78, 32, 31)));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return track(t);
});

class Cards {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private i: number[] = [];
  /** Card centred on c, spanning a and b (half-lengths), lit as if it sat on a ball around "from". */
  card(c: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3, cell: number, from?: THREE.Vector3, part: [number, number, number, number] = [0, 0, 1, 1]) {
    const nrm = from ? c.clone().sub(from).normalize() : a.clone().cross(b).normalize(), k = this.p.length / 3, e = 0.004;
    const u0 = (cell % N) / N, v0 = 1 - (Math.floor(cell / N) + 1) / N;
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = c.clone().addScaledVector(a, s).addScaledVector(b, t); this.p.push(q.x, q.y, q.z); const m = from ? q.clone().sub(from).normalize().lerp(nrm, 0.4).normalize() : nrm; this.n.push(m.x, m.y, m.z); this.u.push(u0 + e + ((s > 0 ? part[2] : part[0]) * (1 - 8 * e)) / N, v0 + e + ((t > 0 ? part[3] : part[1]) * (1 - 8 * e)) / N); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  tube(pts: THREE.Vector3[], r: number[], sides: number) {
    for (let j = 0; j < pts.length - 1; j++) for (let s = 0; s < sides; s++) {
      const k = this.p.length / 3; for (const [q, w] of [[j, s], [j, s + 1], [j + 1, s + 1], [j + 1, s]]) { const a = (w / sides) * 6.283, n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); this.p.push(pts[q].x + n.x * r[q], pts[q].y, pts[q].z + n.z * r[q]); this.n.push(n.x, 0.1, n.z); this.u.push((1 + 0.1 + 0.8 * (w / sides)) / N, 1 - (1 + 0.1 + 0.8 * ((q * 0.37) % 1)) / N); }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return track(g); }
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const plantGeometry = (kind: Species, fine: boolean) => once(`plant-${kind}-${fine}`, () => {
  const g = new Cards(), r = seeded(kind.length * 31 + 5);
  const canopy = (at: THREE.Vector3, rx: number, ry: number, n: number, size: number, cells: number[]) => { for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 1.55, a = i * 2.39996 + r() * 0.5, q = Math.sqrt(Math.max(0, 1 - y * y)), d = 0.72 + r() * 0.34, c = V(at.x + Math.cos(a) * q * rx * d, at.y + y * ry * d, at.z + Math.sin(a) * q * rx * d), out = c.clone().sub(at).normalize(), t = V(-out.z, 0, out.x); if (t.lengthSq() < 0.01) t.set(1, 0, 0); t.normalize().applyAxisAngle(out, r() * 6.3); const b = out.clone().cross(t).addScaledVector(out, 0.35 * (r() - 0.3)).normalize(), s = size * (0.8 + r() * 0.45); g.card(c, t.multiplyScalar(s), b.multiplyScalar(s), cells[Math.floor(r() * cells.length)], V(at.x, at.y - ry * 0.5, at.z)); } };
  if (kind === "mango") { g.tube([V(0, 0, 0), V(0.05, 1.2, 0), V(-0.05, 2.5, 0.05)], [0.26, 0.2, 0.17], fine ? 7 : 4); for (const [x, y, z] of [[1.5, 4, 0.4], [-1.4, 4.2, -0.6], [0.2, 4.6, 1.4]]) g.tube([V(-0.05, 2.4, 0), V(x * 0.6, y - 0.9, z * 0.6), V(x, y, z)], [0.13, 0.08, 0.04], fine ? 5 : 3); for (const [x, y, z, w, h, n] of [[0.2, 5.0, 0.2, 1.7, 1.15, 16], [1.7, 4.2, 0.5, 1.45, 0.9, 12], [-1.7, 4.4, -0.7, 1.5, 0.95, 12], [0.1, 4.3, 1.8, 1.25, 0.85, 10], [0.5, 3.9, -1.7, 1.2, 0.75, 9]] as const) canopy(V(x, y, z), w, h, fine ? n : Math.ceil(n * 0.36), fine ? 0.72 : 1.15, [0, 0, 6, 7]); }
  if (kind === "flame") { g.tube([V(0, 0, 0), V(0.15, 1.5, 0.1), V(0.1, 3, 0)], [0.22, 0.17, 0.14], fine ? 7 : 4); for (const [x, y, z] of [[2.4, 5, 0.6], [-2.2, 4.8, -0.9], [0.5, 5.3, 2.2], [-0.4, 5.1, -2.2]]) g.tube([V(0.1, 2.8, 0), V(x * 0.5, y - 0.7, z * 0.5), V(x, y, z)], [0.12, 0.07, 0.03], fine ? 5 : 3); for (const [x, y, z, w, h, n] of [[0.2, 5.5, 0.1, 1.9, 0.65, 15], [2.1, 5.0, 0.6, 1.7, 0.6, 13], [-2.0, 4.9, -0.7, 1.75, 0.6, 13], [0.5, 5.1, 2.0, 1.6, 0.55, 12], [-0.4, 5.0, -2.1, 1.6, 0.55, 12]] as const) canopy(V(x, y, z), w, h, fine ? n : Math.ceil(n * 0.36), fine ? 0.8 : 1.3, [2, 2, 1, 2, 2, 2]); }
  if (kind === "coconut") { const bend = V(0.9, 8.2, 0.25); g.tube([V(0, 0, 0), V(0.1, 2.2, 0.03), V(0.35, 4.6, 0.1), V(0.62, 6.6, 0.18), bend], [0.24, 0.16, 0.14, 0.125, 0.12], fine ? 7 : 4); const n = fine ? 19 : 10; for (let i = 0; i < n; i++) { const a = i * 2.4, up = 1.05 - (i / n) * 1.6, dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x); let p = bend.clone(); const L = 1.15; let pitch = up; for (let k = 0; k < 3; k++) { const d = dir.clone().multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch)), q = p.clone().addScaledVector(d, L); g.card(p.clone().add(q).multiplyScalar(0.5), d.clone().multiplyScalar(L / 2), side.clone().multiplyScalar(0.52), 3, bend.clone().setY(bend.y - 1.6), [k / 3, 0, (k + 1) / 3, 1]); p = q; pitch -= 0.52; } } }
  if (kind === "banana") for (let s = 0; s < 3; s++) { const x = [0, 0.8, -0.55][s], z = [0, 0.35, 0.7][s], h = [2.3, 1.7, 2][s]; g.tube([V(x, 0, z), V(x, h, z)], [0.13, 0.08], fine ? 6 : 4); const n = fine ? 7 : 5; for (let i = 0; i < n; i++) { const a = i * 2.4 + s, dir = V(Math.cos(a), 0, Math.sin(a)), side = V(-dir.z, 0, dir.x); let p = V(x, h, z), pitch = 1.15 - (i / n) * 0.7; for (let k = 0; k < 2; k++) { const d = dir.clone().multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch)), q = p.clone().addScaledVector(d, 0.95); g.card(p.clone().add(q).multiplyScalar(0.5), d.clone().multiplyScalar(0.475), side.clone().multiplyScalar(0.62), 4, V(x, h - 1, z), [k / 2, 0, (k + 1) / 2, 1]); p = q; pitch -= 0.95; } } }
  if (kind === "shrub") canopy(V(0, 0.35, 0), 0.7, 0.55, fine ? 12 : 5, fine ? 0.36 : 0.55, [6, 7]);
  return g.build();
});

export interface Plant { x: number; y: number; z: number; s: number; r: number; kind: Species; tint: number }
const near = (x: number, z: number, g: number) => buildings.some((b) => { const f = footprint(b, g); return x > f.x && x < f.x + f.w && z > f.z && z < f.z + f.d; });
const onRoad = (x: number, z: number, g: number) => streets.some((s) => (s.axis === "x" ? Math.abs(z - s.at) < s.half + g && x > s.from && x < s.to : Math.abs(x - s.at) < s.half + g && z > s.from && z < s.to));
export const plants = () => once("plants", (): Plant[] => {
  const r = seeded(808), out: Plant[] = [];
  const add = (kind: Species, x: number, z: number, s = 1, y = GROUND) => { out.push({ kind, x, z, y, s: s * (0.78 + r() * 0.5), r: r() * 6.283, tint: r() }); };
  const far = (x: number, z: number, d: number) => out.every((p) => Math.hypot(p.x - x, p.z - z) > d);
  // The square in front of the tower
  for (const [k, x, z, s] of [["flame", -23, 28.6, 1.05], ["mango", -23.2, 16.6, 1], ["mango", 24, 23.5, 0.9], ["flame", 8.6, 30.6, 0.86], ["mango", -8.4, 16.4, 0.82], ["flame", 23, 12, 1], ["coconut", -8.2, 31.6, 0.9], ["banana", -10.4, 32, 0.8], ["coconut", -24.4, 33, 1], ["coconut", 17, 33, 1.05], ["coconut", 24.6, 32, 0.86], ["mango", -21.6, -4, 0.95], ["mango", 21.4, -6, 1.05], ["banana", 23.6, 1.6, 1], ["mango", -23, 5, 0.8]] as const) add(k, x, z, s);
  for (let i = 0; i < 26; i++) { const x = (r() > 0.5 ? 1 : -1) * (17.2 + r() * 2), z = -14 + r() * 26; if (far(x, z, 0.8)) add("shrub", x, z, 1); }
  // Free ground inside blocks, behind houses and by the water
  for (let i = 0; i < 2600 && out.length < 330; i++) {
    const x = -LAND.x + 3 + r() * (2 * LAND.x - 6), z = LAND.z0 + 3 + r() * (LAND.z1 - LAND.z0 - 6), shore = Math.abs(z - riverZ(x)) - RIVER_HALF;
    if (shore < 1.6 || onRoad(x, z, 3) || near(x, z, 1.5) || (Math.abs(x) < 26 && z > -25 && z < 37) || (Math.abs(x) < GHAT.w / 2 + 3 && z > 40 && z < 60) || (x > -80 && x < -42 && z > 25 && z < 37)) continue;
    if (pads.some((p) => x > p.x - 0.5 && x < p.x + p.w + 0.5 && z > p.z - 0.5 && z < p.z + p.d + 0.5 && Math.min(x - p.x, p.x + p.w - x, z - p.z, p.z + p.d - z) < 2.6)) continue;
    const wild = z > riverZ(x), edge = shore < 9, inRing = x > RING.x && x < RING.x + RING.w && z > RING.z && z < RING.z + RING.d, q = r();
    const kind: Species = wild ? (q < 0.34 ? "coconut" : q < 0.62 ? "banana" : q < 0.86 ? "mango" : "shrub") : edge ? (q < 0.5 ? "coconut" : q < 0.7 ? "flame" : "shrub") : inRing ? (q < 0.45 ? "shrub" : q < 0.7 ? "banana" : "mango") : q < 0.38 ? "mango" : q < 0.55 ? "coconut" : q < 0.66 ? "flame" : q < 0.82 ? "banana" : "shrub";
    const room = kind === "mango" || kind === "flame" ? 3.6 : kind === "coconut" ? 2 : 1.2;
    if ((kind === "mango" || kind === "flame") && near(x, z, 2.6)) continue;
    if (far(x, z, room)) add(kind, x, z, inRing && kind === "mango" ? 0.72 : 1);
  }
  // The odd tree at the kerb
  for (const b of buildings) if (b.index % 5 === 2 && b.index > 0) { const [x, z] = toWorld(b, b.w / 2 + 0.65, b.d / 2 - 0.5); if (!near(x, z, 0.3)) add("shrub", x, z, 1.1); }
  return out;
});
