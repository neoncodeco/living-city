import { box, clearRect, doorZone, inside, overlap, sideEdge } from "./geometry";
import type { FloorPlan, Item, ItemType, Rect, Room, Side } from "./types";

const faceFrom: Record<Side, 0 | 1 | 2 | 3> = { n: 0, w: 1, s: 2, e: 3 };

/** Puts furniture against walls, clear of door swings, windows and other pieces. */
class RoomFiller {
  readonly clear: Rect;
  private blocked: Rect[];
  constructor(private p: FloorPlan, private room: Room) {
    this.clear = clearRect(p, room);
    this.blocked = p.doors.filter((d) => d.a === room.id || d.b === room.id).map((d) => doorZone(d, room));
  }
  private free(r: Rect, gap: number) { return inside(r, this.clear) && !this.blocked.some((b) => overlap(r, b, gap)); }
  /** Sliding doors and verandas also need a way through. */
  private coversGlass(side: Side, from: number, to: number, h: number) {
    return this.p.windows.some((v) => v.room === this.room.id && v.side === side && v.sill < h - 0.05 && (v.axis === "x" ? v.x : v.z) + v.w / 2 > from && (v.axis === "x" ? v.x : v.z) - v.w / 2 < to);
  }
  add(type: ItemType, r: Rect, face: 0 | 1 | 2 | 3, h: number): Item {
    const item: Item = { type, room: this.room.id, x: r.x + r.w / 2, z: r.z + r.d / 2, w: r.w, d: r.d, face, h };
    this.p.items.push(item);
    this.blocked.push(r);
    return item;
  }
  wall(type: ItemType, len: number, deep: number, h: number, o: { sides?: Side[]; front?: number; at?: "mid" | "end"; gap?: number } = {}): (Item & { side: Side }) | null {
    const { clear: c } = this;
    const order = o.sides ?? (c.w >= c.d ? ["n", "s", "w", "e"] : ["w", "e", "n", "s"]);
    for (const s of order) {
      const alongX = s === "n" || s === "s", room = alongX ? c.w : c.d, start = alongX ? c.x : c.z;
      if (len > room) continue;
      const slack = room - len, steps = Math.max(1, Math.ceil(slack / 0.1)), tries: number[] = [];
      for (let i = 0; i <= steps; i++) tries.push((slack * i) / steps);
      if (o.at === "end") tries.sort((a, b) => Math.min(a, slack - a) - Math.min(b, slack - b)); else tries.sort((a, b) => Math.abs(a - slack / 2) - Math.abs(b - slack / 2));
      for (const t of tries) {
        const a = start + t;
        const r: Rect = alongX ? { x: a, z: s === "n" ? c.z : c.z + c.d - deep, w: len, d: deep } : { x: s === "w" ? c.x : c.x + c.w - deep, z: a, w: deep, d: len };
        if (!this.free(r, o.gap ?? 0) || this.coversGlass(s, a, a + len, h)) continue;
        if (o.front) {
          const f = o.front;
          const step: Rect = alongX ? { x: a, z: s === "n" ? r.z + deep : r.z - f, w: len, d: f } : { x: s === "w" ? r.x + deep : r.x - f, z: a, w: f, d: len };
          if (!inside(step, c, 0.02) || this.blocked.slice().some((b) => overlap(step, b) && !this.p.doors.some((d) => (d.a === this.room.id || d.b === this.room.id) && doorZone(d, this.room).x === b.x && doorZone(d, this.room).z === b.z))) continue;
        }
        return { ...this.add(type, r, faceFrom[s], h), side: s };
      }
    }
    return null;
  }
  middle(type: ItemType, w: number, d: number, h: number, near?: [number, number]): Item | null {
    const { clear: c } = this;
    for (const [iw, id] of [[w, d], [d, w]] as const) {
      const spots: [number, number][] = [];
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) spots.push([c.x + ((c.w - iw) * i) / 8, c.z + ((c.d - id) * j) / 8]);
      const [mx, mz] = near ?? [c.x + c.w / 2, c.z + c.d / 2];
      spots.sort((a, b) => Math.hypot(a[0] + iw / 2 - mx, a[1] + id / 2 - mz) - Math.hypot(b[0] + iw / 2 - mx, b[1] + id / 2 - mz));
      for (const [x, z] of spots) { const r = { x, z, w: iw, d: id }; if (iw <= c.w && id <= c.d && this.free(r, 0.12)) return this.add(type, r, iw >= id ? 0 : 1, h); }
    }
    return null;
  }
  grid(type: ItemType, w: number, d: number, h: number, stepX: number, stepZ: number, face: 0 | 1 | 2 | 3, max = 99, margin = 0.5) {
    const { clear: c } = this;
    let n = 0;
    const nx = Math.floor((c.w - 2 * margin - w) / stepX) + 1, nz = Math.floor((c.d - 2 * margin - d) / stepZ) + 1;
    const ox = c.x + (c.w - (nx - 1) * stepX - w) / 2, oz = c.z + (c.d - (nz - 1) * stepZ - d) / 2;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const r = { x: ox + i * stepX, z: oz + j * stepZ, w, d };
      if (n < max && this.free(r, 0.05)) { this.add(type, r, face, h); n++; }
    }
    return n;
  }
}

const opposite: Record<Side, Side> = { n: "s", s: "n", e: "w", w: "e" };

export function furnish(p: FloorPlan) {
  for (const room of p.rooms) {
    const f = new RoomFiller(p, room), c = f.clear;
    switch (room.key) {
      case "bed": {
        const wide = room.n === 1 ? 1.75 : 1.5;
        const bed = f.wall("bed", wide, 2.08, 0.55, { front: 0.45 }) ?? f.wall("bed", 1.2, 2, 0.55) ?? f.wall("cot", 0.95, 1.95, 0.5);
        const sides = bed ? ([opposite[bed.side], ...(["n", "s", "e", "w"] as Side[]).filter((s) => s !== opposite[bed.side])]) : undefined;
        if (!f.wall("wardrobe", 1.7, 0.6, 2.05, { sides, at: "end" })) f.wall("wardrobe", 1.05, 0.56, 2.05, { at: "end" });
        if (c.w * c.d > 11) f.wall("desk", 1.1, 0.55, 0.76, { at: "end", front: 0.5 });
        break;
      }
      case "living": {
        const sofa = f.wall("sofa", 2, 0.86, 0.8, { front: 0.5 }) ?? f.wall("sofa", 1.5, 0.82, 0.8);
        if (sofa) {
          const [dx, dz] = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[sofa.side];
          f.wall("tv", 1.5, 0.4, 1.25, { sides: [opposite[sofa.side]] });
          f.middle("coffee", 0.95, 0.55, 0.4, [sofa.x + dx * 1.15, sofa.z + dz * 1.15]);
        }
        if (!p.rooms.some((r) => r.flat === room.flat && r.key === "dining")) f.middle("table", 1.5, 1.7, 0.76);
        f.wall("plant", 0.42, 0.42, 1.2, { at: "end" });
        if (c.w * c.d > 16) f.wall("bookcase", 1, 0.32, 1.7, { at: "end" });
        break;
      }
      case "dining": f.middle("table", 1.9, 1.8, 0.76) ?? f.middle("table", 1.4, 1.5, 0.76); f.wall("fridge", 0.66, 0.66, 1.65, { at: "end" }); f.wall("basin", 0.5, 0.42, 0.85, { at: "end" }); break;
      case "kitchen": {
        const long = Math.max(c.w, c.d);
        for (const len of [Math.min(3, long), 2.2, 1.8, 1.4]) if (f.wall("counter", len, 0.58, 0.88, { front: 0.6 })) break;
        f.wall("shelf", 0.9, 0.35, 1.8, { at: "end" });
        break;
      }
      case "bath": f.wall("shower", 0.85, 0.8, 0.05, { at: "end" }); f.wall("wc", 0.42, 0.68, 0.78, { at: "end" }); f.wall("basin", 0.5, 0.42, 0.85); break;
      case "toilet": f.wall("wc", 0.42, 0.68, 0.78, { at: "end" }); f.wall("basin", 0.5, 0.42, 0.85); break;
      case "study": f.wall("desk", 1.3, 0.6, 0.76, { front: 0.5 }); f.wall("bookcase", 1, 0.32, 1.7, { at: "end" }); break;
      case "store": f.wall("shelf", 1.1, 0.38, 1.8, { at: "end" }); f.wall("washer", 0.6, 0.6, 0.85, { at: "end" }); break;
      case "veranda": f.wall("plant", 0.36, 0.36, 0.9, { sides: ["e", "w"], at: "end" }); break;
      case "stair": {
        // The flight stands at the end away from the landing.
        const door = p.doors.find((q) => q.a === room.id || q.b === room.id), deep = Math.min(c.d - 0.95, 4.2);
        const far = door && door.axis === "x" && door.z < c.z + c.d / 2;
        if (door?.axis === "z") { const w = Math.min(c.w - 0.95, 4.2), right = door.x < c.x + c.w / 2; f.add("stairs", { x: right ? c.x + c.w - w : c.x, z: c.z, w, d: c.d }, 1, 2.6); }
        else f.add("stairs", { x: c.x, z: far ? c.z + c.d - deep : c.z, w: c.w, d: deep }, far ? 2 : 0, 2.6);
        break;
      }
      case "duct": if (c.w > 1.5 && c.d > 1.5) f.middle("lift", 1.5, 1.5, 2.3); break;
      case "shop": {
        f.wall("shopcounter", Math.min(1.8, c.w * 0.55), 0.55, 0.95, { sides: ["e", "w", "n"], at: "mid" });
        for (const side of ["w", "e"] as Side[]) for (const len of [2.4, 1.6, 1]) if (f.wall("shelf", len, 0.4, 2, { sides: [side], at: "end" })) break;
        f.wall("goods", 1.3, 0.5, 0.7, { sides: ["n"] });
        break;
      }
      case "godown": f.grid("goods", 1.2, 0.9, 1, 1.9, 1.7, 0, 24, 0.35); break;
      case "office": f.grid("deskrow", 1.5, 1.4, 0.76, 2.5, 2.4, 0, 40, 0.5); f.wall("shelf", 1.4, 0.4, 1.8, { at: "end" }); break;
      case "meeting": f.middle("meeting", 2.6, 2, 0.76) ?? f.middle("meeting", 1.8, 1.8, 0.76); break;
      case "pantry": f.wall("counter", Math.min(1.8, Math.max(c.w, c.d)), 0.55, 0.88); break;
      case "guard": f.wall("cot", 0.85, 1.85, 0.45); f.wall("desk", 0.9, 0.5, 0.76); break;
      case "parking": f.grid("column", 0.45, 0.45, 2.7, 5.4, 5, 0, 30, 0.2); f.grid("car", 1.75, 4.1, 1.45, 2.7, 5, 2, 12, 0.35); f.grid("motorbike", 0.7, 1.9, 1.05, 1.1, 2.6, 2, 5, 0.2); break;
      case "prayer": f.add("minbar", { x: c.x + c.w / 2 + 1.1, z: c.z, w: 0.9, d: 1.5 }, 0, 1.9); f.grid("column", 0.42, 0.42, 3, 4.6, 4.4, 0, 12, 0.9); f.grid("carpet", c.w - 1.6, 0.95, 0.02, c.w, 1.2, 0, 14, 0.4); break;
      case "ablution": f.wall("tap", Math.min(4, Math.max(c.w, c.d) - 0.6), 0.55, 0.9); break;
      case "class": f.wall("blackboard", 2.6, 0.12, 2, { sides: ["w", "e", "n"] }); f.grid("bench", 0.95, 1.6, 0.76, 1.45, 2.1, 3, 20, 0.7); break;
      case "workshop": f.wall("machine", 2, 0.9, 1.3); f.wall("shelf", 2.4, 0.5, 2, { at: "end" }); f.grid("machine", 1.6, 0.8, 1.1, 3, 2.6, 0, 6, 0.9); f.wall("goods", 1.4, 0.8, 1, { at: "end" }); break;
      case "bare": f.grid("column", 0.42, 0.42, 2.8, 4.4, 4.2, 0, 30, 0.1); f.wall("bricks", 1.6, 0.9, 0.8, { at: "end" }); f.middle("bricks", 1.2, 0.8, 0.6); break;
      case "lobby": case "hall": case "corridor": break;
    }
  }
  return p;
}
export { box, sideEdge };
