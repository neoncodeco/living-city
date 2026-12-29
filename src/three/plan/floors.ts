import { furnish } from "./furnish";
import { sharedEdge, sideEdge, sides } from "./geometry";
import { templateFor, templates, type TemplateSpec, type Template } from "./templates";
import type { Door, FloorPlan, Room, RoomKey, Side, Win } from "./types";

export const CORE = 3;
export type FloorUse = "flats" | "shops" | "office" | "parking" | "prayer" | "school" | "workshop" | "bare";
export interface FloorSpec { w: number; d: number; use: FloorUse; perFloor: 1 | 2 | 4; template?: string; seed?: number; /** Sides with another building against them get no windows. */ blind?: Side[]; floor?: number }

const empty = (w: number, d: number): FloorPlan => ({ w, d, rooms: [], doors: [], windows: [], items: [], flats: [] });
const snap = (v: number) => Math.round(v * 1000) / 1000;

export class Drawer {
  constructor(readonly p: FloorPlan, private blind: Side[]) {}
  room(id: string, key: RoomKey, x0: number, z0: number, x1: number, z1: number, extra: Partial<Room> = {}): Room {
    const r: Room = { id, key, x: snap(Math.min(x0, x1)), z: snap(Math.min(z0, z1)), w: Math.abs(snap(x1) - snap(x0)), d: Math.abs(snap(z1) - snap(z0)), ...extra };
    this.p.rooms.push(r);
    return r;
  }
  find(id: string) { return this.p.rooms.find((r) => r.id === id)!; }
  door(a: string, b: string, o: { at?: "start" | "end" | "mid"; open?: boolean; into?: string; w?: number } = {}) {
    const ra = this.find(a), rb = this.find(b), e = sharedEdge(ra, rb);
    if (!e) throw new Error(`${a} and ${b} do not touch`);
    const len = e.to - e.from;
    const small = [ra.key, rb.key].some((k) => k === "bath" || k === "toilet" || k === "store" || k === "duct");
    const w = o.open ? Math.min(len - 0.3, Math.max(0.9, len * 0.62), 2.4) : Math.min(o.w ?? (small ? 0.75 : 0.9), len - 0.2);
    const pad = 0.12 + w / 2;
    const at = o.at === "start" ? e.from + pad : o.at === "end" ? e.to - pad : (e.from + e.to) / 2;
    const quiet = (k: RoomKey) => k === "hall" || k === "lobby" || k === "corridor" || k === "dining";
    const into = o.into ?? (quiet(rb.key) && !quiet(ra.key) ? a : b);
    const d: Door = { a, b, axis: e.axis, x: snap(e.axis === "x" ? at : e.line), z: snap(e.axis === "x" ? e.line : at), w: snap(w), open: !!o.open, into, hinge: o.at === "end" ? 1 : -1 };
    this.p.doors.push(d);
  }
  outside(room: string, side: Side, w: number, o: { shutter?: boolean; open?: boolean; at?: number } = {}) {
    const e = sideEdge(this.find(room), side), at = o.at ?? (e.from + e.to) / 2;
    this.p.doors.push({ a: room, b: "out", axis: e.axis, x: snap(e.axis === "x" ? at : e.line), z: snap(e.axis === "x" ? e.line : at), w: snap(w), open: !!o.open, shutter: o.shutter, into: room, hinge: 1 });
  }
  /** Windows on every free outside wall, sized for the room. */
  windows() {
    const { p } = this;
    for (const r of p.rooms) {
      if (["veranda", "duct", "parking", "bare", "godown"].includes(r.key)) continue;
      for (const s of sides) {
        const e = sideEdge(r, s);
        if (Math.abs(Math.abs(e.line) - (e.axis === "x" ? p.d : p.w) / 2) > 1e-3 || this.blind.includes(s)) continue;
        let free: [number, number][] = [[e.from + 0.35, e.to - 0.35]];
        for (const d of p.doors) if (d.axis === e.axis && Math.abs((e.axis === "x" ? d.z : d.x) - e.line) < 1e-3) {
          const c = e.axis === "x" ? d.x : d.z;
          free = free.flatMap(([a, b]): [number, number][] => [[a, Math.min(b, c - d.w / 2 - 0.25)], [Math.max(a, c + d.w / 2 + 0.25), b]]).filter(([a, b]) => b - a > 0.5);
        }
        const spot = free.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0];
        if (!spot) continue;
        const len = spot[1] - spot[0], small = ["bath", "toilet", "store", "ablution", "guard"].includes(r.key);
        const put = (at: number, w: number, sill: number, h: number) => {
          const v: Win = { room: r.id, side: s, axis: e.axis, x: snap(e.axis === "x" ? at : e.line), z: snap(e.axis === "x" ? e.line : at), w: snap(w), sill, h };
          p.windows.push(v);
        };
        const mid = (spot[0] + spot[1]) / 2;
        if (small) put(mid, Math.min(0.6, len), 1.5, 0.6);
        else if (r.key === "stair" || r.key === "lobby" || r.key === "hall" || r.key === "dining" && len < 0.9) put(mid, Math.min(0.9, len), 1.1, 1.1);
        else if (["office", "class", "prayer", "workshop", "corridor", "shop"].includes(r.key)) { const n = Math.max(1, Math.floor(len / 2.5)); for (let i = 0; i < n; i++) put(spot[0] + (len * (i + 0.5)) / n, Math.min(1.8, len / n - 0.4), 0.9, 1.4); }
        else if (r.key === "kitchen") put(mid, Math.min(1.1, len), 1.1, 1.05);
        else put(mid, Math.min(1.7, len * 0.62 + 0.3, len), 0.75, 1.4);
      }
    }
  }
}

/** Adds one home. sx and sz mirror the drawing so that its stair side meets the core. */
export function addFlat(dr: Drawer, id: string, name: string, spec: { name: string }, t: Template, w: number, d: number, ox: number, oz: number, sx: 1 | -1, sz: 1 | -1, blind: Side[], veranda = { w: 3.4, out: 1.2 }) {
  const { p } = dr;
  const rid = (r: string) => `${id}-${r}`;
  for (const r of t.rooms) dr.room(rid(r.id), r.key, ox + sx * r.x, oz + sz * r.z, ox + sx * (r.x + r.w), oz + sz * (r.z + r.d), { n: r.n, flat: id });
  for (const q of t.doors) {
    const e = sharedEdge(t.rooms.find((r) => r.id === q.a)!, t.rooms.find((r) => r.id === q.b)!)!;
    const flips = e.axis === "x" ? sx < 0 : sz < 0;
    dr.door(rid(q.a), rid(q.b), { open: q.open, at: !flips || q.at === "mid" ? q.at : q.at === "start" ? "end" : "start" });
  }
  for (const v of t.verandas) {
    const host = dr.find(rid(v.room)), side: Side = (v.side === "front") === sz > 0 ? "s" : "n";
    const e = sideEdge(host, side);
    if (blind.includes(side) || Math.abs(Math.abs(e.line) - p.d / 2) > 1e-3) continue;
    const len = Math.min(host.w - 0.1, veranda.w), out = side === "s" ? 1 : -1, x = host.x + (host.w - len) / 2;
    const vr = dr.room(rid(`veranda${p.rooms.filter((r) => r.flat === id && r.key === "veranda").length + 1}`), "veranda", x, e.line, x + len, e.line + out * veranda.out, { flat: id });
    dr.door(vr.id, host.id, { at: "start", into: host.id, w: 0.85 });
  }
  p.flats.push({ id, name, template: spec.name, rooms: p.rooms.filter((r) => r.flat === id).map((r) => r.id), gross: { x: Math.min(ox, ox + sx * w), z: Math.min(oz, oz + sz * d), w, d } });
}

/** Stair, landing and duct in a strip x0..x1, with the landing where the front doors are. */
function addCore(dr: Drawer, x0: number, x1: number, from: number, to: number) {
  const { d } = dr.p, back = -d / 2, front = d / 2;
  const a = Math.max(back, from), b = Math.min(front, to);
  dr.room("lobby", "lobby", x0, a, x1, b);
  const behind = a - back, ahead = front - b;
  const stairBehind = behind >= ahead;
  for (const [size, id, z0, z1] of [[behind, "back", back, a], [ahead, "front", b, front]] as const) {
    if (size < 0.02) continue;
    const isStair = (id === "back") === stairBehind;
    dr.room(id, isStair ? "stair" : size > 1.6 ? "duct" : "store", x0, z0, x1, z1);
    dr.door("lobby", id, isStair ? { open: true } : { at: "mid" });
  }
}

export function flatEntry(spec: TemplateSpec, w: number, d: number): number {
  const t = spec.make(w, d), r = t.rooms.find((q) => q.id === t.entry)!;
  // Near the room's front corner, away from the middle where furniture goes.
  return Math.min(r.z + r.d - 0.12 - 0.5, r.z + Math.max(0.62, r.d - 0.75));
}
export const flatRect = (s: Pick<FloorSpec, "w" | "d" | "perFloor">) => ({ w: s.perFloor === 1 ? s.w - CORE : (s.w - CORE) / 2, d: s.perFloor === 4 ? s.d / 2 : s.d });
export function pickTemplate(s: FloorSpec): TemplateSpec {
  const r = flatRect(s), blind = s.blind ?? [];
  // A home needs daylight where its bedrooms are.
  const lit = (t: TemplateSpec) => !(t.needs.includes("back") && (s.perFloor === 4 || blind.includes("n"))) && !(t.needs.includes("side") && (blind.includes("e") || blind.includes("w")));
  const wish = s.template ? templates[s.template] : null;
  const t = wish && wish.fits(r.w, r.d) && lit(wish) ? wish : templateFor(r.w, r.d, s.seed ?? 0, lit);
  if (!t) throw new Error(`No home fits ${r.w.toFixed(1)} by ${r.d.toFixed(1)} m`);
  return t;
}

export function makeFloor(s: FloorSpec): FloorPlan {
  const p = empty(s.w, s.d), blind = s.blind ?? [], dr = new Drawer(p, blind);
  const { w, d } = s, L = -w / 2, R = w / 2, B = -d / 2, F = d / 2;
  const fl = flatRect(s), one = s.perFloor === 1;
  const cx0 = one ? L : -CORE / 2, cx1 = one ? L + CORE : CORE / 2;
  /** Left and right parts beside the core. */
  const wings: { x0: number; x1: number; sx: 1 | -1; tag: string }[] = one ? [{ x0: cx1, x1: R, sx: 1, tag: "a" }] : [{ x0: cx0, x1: L, sx: -1, tag: "a" }, { x0: cx1, x1: R, sx: 1, tag: "b" }];

  if (s.use === "flats") {
    const spec = pickTemplate(s), t = spec.make(fl.w, fl.d), e = flatEntry(spec, fl.w, fl.d), n = s.floor ?? 1;
    if (s.perFloor === 4) {
      addCore(dr, cx0, cx1, -e - 0.8, e + 0.8);
      const letters = ["A", "B", "C", "D"];
      let i = 0;
      for (const sz of [1, -1] as const) for (const g of wings) {
        const id = letters[i++];
        addFlat(dr, id, `${n}${id}`, spec, t, fl.w, fl.d, g.x0, 0, g.sx, sz, blind);
        entrance(dr, id, t.entry, sz * e);
      }
    } else {
      addCore(dr, cx0, cx1, B + e - 0.8, B + e + 0.8);
      wings.forEach((g, i) => {
        const id = ["A", "B"][i];
        addFlat(dr, id, `${n}${id}`, spec, t, fl.w, fl.d, g.x0, B, g.sx, 1, blind);
        entrance(dr, id, t.entry, B + e);
      });
    }
  } else if (s.use === "shops") {
    addCore(dr, cx0, cx1, 0.4, F);
    dr.outside("lobby", "s", 1.2);
    const deep = Math.min(d * 0.62, 7.5);
    for (const g of wings) {
      const len = Math.abs(g.x1 - g.x0), n = Math.max(1, Math.round(len / 3.7));
      for (let i = 0; i < n; i++) {
        const id = `${g.tag}${i + 1}`, a = g.x0 + (g.sx * len * i) / n, b = g.x0 + (g.sx * len * (i + 1)) / n;
        dr.room(id, "shop", a, F - deep, b, F, { n: p.rooms.filter((r) => r.key === "shop").length + 1 });
        dr.outside(id, "s", Math.abs(b - a) - 0.6, { shutter: true, open: true });
      }
      dr.room(`${g.tag}-store`, "godown", g.x0, B, g.x1, F - deep);
      dr.door(`${g.tag}-store`, `${g.tag}1`, { at: "mid" });
    }
  } else if (s.use === "parking") {
    addCore(dr, cx0, cx1, -0.4, F);
    dr.outside("lobby", "s", 1.4);
    for (const g of wings) {
      const guard = g.tag === "a" && Math.abs(g.x1 - g.x0) > 5;
      if (guard) {
        const e = g.x0 + g.sx * 2.4;
        dr.room("guard", "guard", g.x0, B, e, B + 2.3);
        dr.room("a-strip", "store", e, B, g.x1, B + 2.3);
        dr.room("a-park", "parking", g.x0, B + 2.3, g.x1, F);
        dr.door("a-park", "guard", { at: "mid" });
        dr.door("a-park", "a-strip", { at: "mid" });
      } else dr.room(`${g.tag}-park`, "parking", g.x0, B, g.x1, F);
      dr.outside(`${g.tag}-park`, "s", Math.min(Math.abs(g.x1 - g.x0) - 0.8, 6), { open: true });
      dr.door("lobby", `${g.tag}-park`, { at: "mid" });
    }
  } else if (s.use === "office") {
    addCore(dr, cx0, cx1, -0.6, Math.min(F, 2.6));
    for (const g of wings) {
      const t = 2.4, len = Math.abs(g.x1 - g.x0);
      dr.room(`${g.tag}-toilet`, "toilet", g.x0, B, g.x0 + g.sx * 1.8, B + t);
      dr.room(`${g.tag}-pantry`, "pantry", g.x0 + g.sx * 1.8, B, g.x0 + g.sx * Math.min(4, len - 2), B + t);
      dr.room(`${g.tag}-meet`, "meeting", g.x0 + g.sx * Math.min(4, len - 2), B, g.x1, B + t);
      dr.room(`${g.tag}-office`, "office", g.x0, B + t, g.x1, F, { n: g.tag === "a" ? 1 : 2 });
      for (const k of ["toilet", "pantry", "meet"]) dr.door(`${g.tag}-office`, `${g.tag}-${k}`, { at: "mid" });
      dr.door("lobby", `${g.tag}-office`, { at: "mid" });
    }
  } else if (s.use === "school") {
    // Classrooms behind an open passage along the front.
    const z = F - 2.1;
    dr.room("corridor", "corridor", L, z, R, F);
    dr.outside("corridor", "s", 1.8, { open: true });
    dr.room("stairs", "stair", L, B, L + CORE + 0.4, z);
    dr.door("corridor", "stairs", { open: true });
    dr.room("toilet", "toilet", R - 2.4, B, R, z);
    dr.door("corridor", "toilet", { at: "mid" });
    const a = L + CORE + 0.4, b = R - 2.4, n = Math.max(1, Math.round((b - a) / 7));
    for (let i = 0; i < n; i++) { dr.room(`class${i + 1}`, "class", a + ((b - a) * i) / n, B, a + ((b - a) * (i + 1)) / n, z, { n: i + 1 }); dr.door("corridor", `class${i + 1}`, { at: "end" }); }
  } else if (s.use === "prayer") {
    dr.room("hall", "prayer", L, B, R, F - 3);
    dr.room("ablution", "ablution", L, F - 3, L + w * 0.36, F);
    dr.room("entry", "lobby", L + w * 0.36, F - 3, R - 3.2, F);
    dr.room("stairs", "stair", R - 3.2, F - 3, R, F);
    dr.outside("entry", "s", 2, { open: true });
    dr.door("entry", "hall", { open: true });
    dr.door("entry", "ablution", { at: "mid" });
    dr.door("entry", "stairs", { open: true });
  } else if (s.use === "workshop") {
    dr.room("work", "workshop", L, B, R, F);
    dr.outside("work", "s", Math.min(3, w * 0.4), { shutter: true, open: true });
  } else {
    dr.room("bare", "bare", L, B, cx0 === L ? R : cx0, F);
    if (!one) { addCore(dr, cx0, cx1, -0.8, 0.8); dr.room("bare2", "bare", cx1, B, R, F); dr.door("lobby", "bare", { open: true }); dr.door("lobby", "bare2", { open: true }); }
    else { dr.p.rooms.pop(); addCore(dr, cx0, cx1, -0.8, 0.8); dr.room("bare", "bare", cx1, B, R, F); dr.door("lobby", "bare", { open: true }); }
  }
  dr.windows();
  return furnish(p);
}

function entrance(dr: Drawer, id: string, entry: string, z: number) {
  const r = dr.find(`${id}-${entry}`), lobby = dr.find("lobby");
  const e = sharedEdge(lobby, r);
  if (!e) throw new Error(`Flat ${id} has no way in`);
  const w = Math.min(1, e.to - e.from - 0.16), at = Math.min(e.to - w / 2 - 0.08, Math.max(e.from + w / 2 + 0.08, z));
  dr.p.doors.push({ a: "lobby", b: r.id, axis: "z", x: e.line, z: snap(at), w: snap(w), open: false, into: r.id, hinge: 1 });
}

