import type { Rect } from "../plan/types";

export interface Pose { x: number; z: number; /** Turn about the vertical, for models that face +z. */ heading: number; speed: number }
/** A closed route driven at a known pace. Where a mover is depends only on the time, so nothing drifts or collides. */
export class Route {
  readonly period: number;
  readonly length: number;
  private t: Float64Array;
  constructor(private pts: [number, number][], private pace: (x: number, z: number, bend: number) => number) {
    const n = pts.length;
    this.t = new Float64Array(n + 1);
    let time = 0, len = 0;
    const heading = (i: number) => { const a = pts[(i + n) % n], b = pts[(i + 1) % n]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    // Pace is smoothed over a few metres, so movers brake and pull away instead of jumping.
    const raw = pts.map((p, i) => { let turn = heading(i + 1) - heading(i - 1); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); return pace(p[0], p[1], Math.abs(turn)); });
    const reach = 9;
    const v = raw.map((_, i) => { let s = 0, w = 0; for (let k = -reach; k <= reach; k++) { const g = 1 - Math.abs(k) / (reach + 1); s += raw[(i + k + n) % n] * g; w += g; } return Math.max(0.15, s / w); });
    this.speeds = v;
    for (let i = 0; i < n; i++) { const b = pts[(i + 1) % n], d = Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]); this.t[i] = time; len += d; time += d / ((v[i] + v[(i + 1) % n]) / 2); }
    this.t[n] = time;
    this.period = time;
    this.length = len;
  }
  private speeds: number[];
  at(time: number, out: Pose): Pose {
    const n = this.pts.length;
    const u = ((time % this.period) + this.period) % this.period;
    let lo = 0, hi = n;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.t[m] <= u) lo = m; else hi = m; }
    const f = (u - this.t[lo]) / (this.t[lo + 1] - this.t[lo] || 1), a = this.pts[lo], b = this.pts[(lo + 1) % n], c = this.pts[(lo + 2) % n];
    out.x = a[0] + (b[0] - a[0]) * f;
    out.z = a[1] + (b[1] - a[1]) * f;
    const h0 = Math.atan2(b[0] - a[0], b[1] - a[1]);
    let d = Math.atan2(c[0] - b[0], c[1] - b[1]) - h0;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    out.heading = h0 + d * f;
    out.speed = this.speeds[lo];
    return out;
  }
}

/**
 * Rounded rectangle. "left" keeps the block on the mover's left: east along its south side, then north, west and south.
 * That is how traffic circles a block when it drives on the left.
 */
export function ring(r: Rect, grow: number, radius: number, left = true, step = 0.5): [number, number][] {
  const x0 = r.x - grow, x1 = r.x + r.w + grow, z0 = r.z - grow, z1 = r.z + r.d + grow, R = Math.max(0.3, radius);
  const pts: [number, number][] = [];
  const line = (ax: number, az: number, bx: number, bz: number) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step)); for (let i = 0; i < n; i++) pts.push([ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n]); };
  const arc = (cx: number, cz: number, from: number) => { const n = Math.max(3, Math.round((R * Math.PI) / 2 / step)); for (let i = 0; i < n; i++) { const a = from - (Math.PI / 2) * (i / n); pts.push([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); } };
  line(x0 + R, z1, x1 - R, z1); arc(x1 - R, z1 - R, Math.PI / 2);
  line(x1, z1 - R, x1, z0 + R); arc(x1 - R, z0 + R, 0);
  line(x1 - R, z0, x0 + R, z0); arc(x0 + R, z0 + R, -Math.PI / 2);
  line(x0, z0 + R, x0, z1 - R); arc(x0 + R, z1 - R, -Math.PI);
  return left ? pts : pts.reverse();
}
/** There and back along a line, with a small turn at each end. */
export function shuttle(line: [number, number][], half: number): [number, number][] {
  const n = line.length, side = (i: number): [number, number] => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) { const [sx, sz] = side(i); out.push([line[i][0] + sx * half, line[i][1] + sz * half]); }
  const cap = (i: number, dir: 1 | -1) => { const [sx, sz] = side(i), k = Math.max(4, Math.round(half * 4)); for (let j = 1; j < k; j++) { const a = (Math.PI * j) / k; out.push([line[i][0] + dir * (sx * Math.cos(a) * half + sz * Math.sin(a) * half), line[i][1] + dir * (sz * Math.cos(a) * half - sx * Math.sin(a) * half)]); } };
  cap(n - 1, 1);
  for (let i = n - 1; i >= 0; i--) { const [sx, sz] = side(i); out.push([line[i][0] - sx * half, line[i][1] - sz * half]); }
  cap(0, -1);
  return out;
}
