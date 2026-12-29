import * as THREE from "three";

/** What a surface is made of. The solid shader draws each one. */
export const K = { plaster: 0, brick: 1, tin: 2, smooth: 3, wood: 4, tile: 5, cloth: 6, shutter: 7, concrete: 8, leaf: 9, lamp: 10, mosaic: 12, carpet: 13, person: 14 } as const;
export type Kind = (typeof K)[keyof typeof K];
type V = readonly [number, number, number];
const cache = new Map<string, [number, number, number]>();
function rgb(hex: string): [number, number, number] {
  let c = cache.get(hex);
  if (!c) { const n = parseInt(hex.slice(1), 16); c = [n >> 16, (n >> 8) & 255, n & 255]; cache.set(hex, c); }
  return c;
}
interface BoxOptions { turn?: number; skip?: string; low?: number }

/**
 * Collects many shapes into one mesh. Every vertex knows its colour, material kind, building and floor,
 * so a whole neighbourhood is drawn in one call and any building can still be moved, lowered or lit.
 */
export class Bin {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private info: number[] = []; private uvs: number[] = []; private idx: number[] = [];
  building = -1; floor = 0;
  private tx = 0; private ty = 0; private tz = 0; private c = 1; private s = 0;
  constructor(private withUv = false) {}
  place(x: number, z: number, quarterTurns = 0, y = 0) { this.tx = x; this.ty = y; this.tz = z; [this.c, this.s] = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const)[((quarterTurns % 4) + 4) % 4]; return this; }
  placeAngle(x: number, z: number, angle: number, y = 0) { this.tx = x; this.ty = y; this.tz = z; this.c = Math.cos(angle); this.s = Math.sin(angle); return this; }
  get triangles() { return this.idx.length / 3; }
  private vert(p: V, n: V, c: readonly number[], k: number, shade: number, u = 0, v = 0) {
    this.pos.push(this.tx + p[0] * this.c + p[2] * this.s, this.ty + p[1], this.tz - p[0] * this.s + p[2] * this.c);
    this.nor.push(n[0] * this.c + n[2] * this.s, n[1], -n[0] * this.s + n[2] * this.c);
    this.col.push(Math.min(255, c[0] * shade), Math.min(255, c[1] * shade), Math.min(255, c[2] * shade), k);
    this.info.push(this.building, this.floor);
    if (this.withUv) this.uvs.push(u, v);
    return this.pos.length / 3 - 1;
  }
  /** Corners run anticlockwise seen from the front. "low" darkens the first two, for soft contact shade. */
  quad(a: V, b: V, c: V, d: V, color: string | readonly number[], kind: number, o: { low?: number; uv?: readonly [number, number, number, number]; normal?: V } = {}) {
    const col = typeof color === "string" ? rgb(color) : color;
    let n = o.normal;
    if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; const x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z) || 1; n = [x / l, y / l, z / l]; }
    const [u0, v0, u1, v1] = o.uv ?? [0, 0, 1, 1], low = o.low ?? 1;
    const i = this.vert(a, n, col, kind, low, u0, v0); this.vert(b, n, col, kind, low, u1, v0); this.vert(c, n, col, kind, 1, u1, v1); this.vert(d, n, col, kind, 1, u0, v1);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  tri(a: V, b: V, c: V, color: string, kind: number) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], l = Math.hypot(x, y, z) || 1, n: V = [x / l, y / l, z / l];
    const i = this.vert(a, n, rgb(color), kind, 1); this.vert(b, n, rgb(color), kind, 1); this.vert(c, n, rgb(color), kind, 1);
    this.idx.push(i, i + 1, i + 2);
  }
  /** Box by centre x/z and bottom y. "skip" leaves out faces: t b n s e w. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, kind: number = K.smooth, o: BoxOptions = {}) {
    const cs = Math.cos(o.turn ?? 0), sn = Math.sin(o.turn ?? 0), hw = w / 2, hd = d / 2, skip = o.skip ?? "", low = o.low;
    const p = (a: number, b: number, c: number): V => [x + a * hw * cs + c * hd * sn, y + b * h, z - a * hw * sn + c * hd * cs];
    if (!skip.includes("s")) this.quad(p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1), color, kind, { low });
    if (!skip.includes("n")) this.quad(p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1), color, kind, { low });
    if (!skip.includes("e")) this.quad(p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1), color, kind, { low });
    if (!skip.includes("w")) this.quad(p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1), color, kind, { low });
    if (!skip.includes("t")) this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1), color, kind);
    if (!skip.includes("b")) this.quad(p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1), color, kind);
  }
  /** Turned solid from rings of [height, radius]. */
  lathe(x: number, y: number, z: number, rings: readonly (readonly [number, number])[], sides: number, color: string, kind: number = K.smooth) {
    const col = rgb(color);
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < sides; i++) {
      const [h0, r0] = rings[r], [h1, r1] = rings[r + 1], a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2, up = (r0 - r1) / (Math.hypot(h1 - h0, r0 - r1) || 1), out = Math.sqrt(Math.max(0, 1 - up * up));
      const n = (t: number): V => [Math.sin(t) * out, up, Math.cos(t) * out], p = (t: number, h: number, q: number): V => [x + Math.sin(t) * q, y + h, z + Math.cos(t) * q];
      const k = this.vert(p(a, h0, r0), n(a), col, kind, 1); this.vert(p(b, h0, r0), n(b), col, kind, 1); this.vert(p(b, h1, r1), n(b), col, kind, 1); this.vert(p(a, h1, r1), n(a), col, kind, 1);
      this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  cyl(x: number, y: number, z: number, r: number, h: number, color: string, kind: number = K.smooth, sides = 8, top = r) { this.lathe(x, y, z, [[0, r], [h, top], [h, 0]], sides, color, kind); }
  dome(x: number, y: number, z: number, r: number, color: string, sides = 16, tall = 1, kind: number = K.smooth) { this.lathe(x, y, z, Array.from({ length: 8 }, (_, i) => [Math.sin((i / 7) * Math.PI / 2) * r * tall, Math.cos((i / 7) * Math.PI / 2) * r] as const), sides, color, kind); }
  /** Bar between two points. */
  bar(a: V, b: V, r: number, color: string, kind: number = K.smooth) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...(d as [number, number, number])), f = [d[0] / l, d[1] / l, d[2] / l], ref = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let u = cross(ref, f); const ul = Math.hypot(u[0], u[1], u[2]); u = u.map((k) => k / ul); const v = cross(f, u);
    const c = (o: V, i: number): V => { const s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i & 3]; return [o[0] + (u[0] * s[0] + v[0] * s[1]) * r, o[1] + (u[1] * s[0] + v[1] * s[1]) * r, o[2] + (u[2] * s[0] + v[2] * s[1]) * r]; };
    for (let i = 0; i < 4; i++) this.quad(c(a, i), c(a, i + 1), c(b, i + 1), c(b, i), color, kind);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("aCol", new THREE.Uint8BufferAttribute(this.col, 4));
    g.setAttribute("aInfo", new THREE.Int16BufferAttribute(this.info, 2));
    if (this.withUv) g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    g.setIndex(this.idx);
    this.pos = []; this.nor = []; this.col = []; this.info = []; this.uvs = [];
    return g;
  }
}
export interface Bins { solid: Bin; glass: Bin; grille: Bin; sign: Bin }
export const newBins = (): Bins => ({ solid: new Bin(), glass: new Bin(true), grille: new Bin(true), sign: new Bin(true) });
/** Glass types understood by the window shader. */
export const G = { home: 0, shop: 1, office: 2, dark: 3, unit: 4, stair: 5, arch: 6, clear: 7 } as const;
/** Packs what the window shader needs: a random number, the size in metres and the type. */
export const glassInfo = (seed: number, w: number, h: number): [number, number, number] => [Math.floor(seed * 255), Math.min(255, w * 20), Math.min(255, h * 20)];
