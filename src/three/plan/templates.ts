import type { Rect, RoomKey } from "./types";

/**
 * Homes drawn on a w by d rectangle. x runs from the stair (0) to the outside wall (w),
 * z from the back (0) to the front (d). The entrance is always on the x = 0 wall.
 */
export interface TRoom extends Rect { id: string; key: RoomKey; n?: number }
export interface TDoor { a: string; b: string; at?: "start" | "end" | "mid"; open?: boolean }
export interface Template { rooms: TRoom[]; doors: TDoor[]; entry: string; verandas: { room: string; side: "front" | "back" }[] }
export interface TemplateSpec { name: string; label: string; beds: number; /** Outside walls the bedrooms rely on for windows. */ needs: ("back" | "side")[]; fits: (w: number, d: number) => boolean; make: (w: number, d: number) => Template }

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const span = (id: string, key: RoomKey, x0: number, z0: number, x1: number, z1: number, n?: number): TRoom => ({ id, key, n, x: x0, z: z0, w: x1 - x0, d: z1 - z0 });

export const templates: Record<string, TemplateSpec> = {
  oneBed: {
    name: "oneBed", label: "One bedroom, back kitchen", beds: 1, needs: [],
    fits: (w, d) => w >= 6 && w <= 8.2 && d >= 6.2 && d <= 8.6,
    make: (w, d) => {
      const m = w * 0.52, z = d - clamp(d * 0.62, 3.8, 5), k = m * 0.58;
      return {
        rooms: [span("living", "living", 0, z, m, d), span("bed1", "bed", m, z, w, d, 1), span("kitchen", "kitchen", 0, 0, k, z), span("bath1", "bath", k, 0, k + 1.9, z), span("store", "store", k + 1.9, 0, w, z)],
        doors: [{ a: "living", b: "bed1", at: "start" }, { a: "living", b: "kitchen", at: "start" }, { a: "living", b: "bath1", at: "end" }, { a: "bed1", b: "store", at: "end" }],
        entry: "living", verandas: [{ room: "bed1", side: "front" }],
      };
    },
  },
  twoBed: {
    name: "twoBed", label: "Two bedrooms on a cross passage", beds: 2, needs: ["back"],
    fits: (w, d) => w >= 6.6 && w <= 9.6 && d >= 8 && d <= 11.6,
    make: (w, d) => {
      const f = clamp(d * 0.44, 3.7, 4.9), z2 = d - f, z1 = z2 - 1.15, m = w * 0.53, k = clamp(w * 0.29, 2, 2.7), b = k + 1.7;
      return {
        rooms: [span("living", "living", 0, z2, m, d), span("bed1", "bed", m, z2, w, d, 1), span("hall", "hall", 0, z1, w, z2), span("kitchen", "kitchen", 0, 0, k, z1), span("bath1", "bath", k, 0, b, z1), span("bed2", "bed", b, 0, w, z1, 2)],
        doors: [{ a: "hall", b: "living", at: "mid", open: true }, { a: "hall", b: "bed1", at: "start" }, { a: "hall", b: "kitchen", at: "end" }, { a: "hall", b: "bath1", at: "start" }, { a: "hall", b: "bed2", at: "start" }],
        entry: "hall", verandas: [{ room: "living", side: "front" }],
      };
    },
  },
  threeBed: {
    name: "threeBed", label: "Three bedrooms around a dining room", beds: 3, needs: ["back"],
    fits: (w, d) => w >= 9.6 && w <= 13 && d >= 9.8 && d <= 13.4,
    make: (w, d) => {
      const f = clamp(d * 0.4, 3.9, 4.8), z3 = d - f, zh = z3 - 1.15, z1 = zh - 1.75, c = w * 0.45, m = c + (w - c) * 0.46, k = w * 0.31;
      return {
        rooms: [span("living", "living", 0, z3, w * 0.4, d), span("bed2", "bed", w * 0.4, z3, w * 0.7, d, 2), span("bed1", "bed", w * 0.7, z3, w, d, 1),
          span("dining", "dining", 0, z1, c, z3), span("hall", "hall", c, zh, w, z3), span("bath1", "bath", c, z1, m, zh), span("bath2", "bath", m, z1, w, zh),
          span("kitchen", "kitchen", 0, 0, k, z1), span("bed3", "bed", k, 0, w, z1, 3)],
        doors: [{ a: "dining", b: "living", at: "mid", open: true }, { a: "dining", b: "hall", at: "mid", open: true }, { a: "hall", b: "bed2", at: "start" }, { a: "hall", b: "bed1", at: "start" }, { a: "hall", b: "bath1", at: "start" }, { a: "dining", b: "kitchen", at: "start" }, { a: "dining", b: "bed3", at: "end" }, { a: "bed3", b: "bath2", at: "end" }],
        entry: "dining", verandas: [{ room: "living", side: "front" }, { room: "bed3", side: "back" }],
      };
    },
  },
  fourBed: {
    name: "fourBed", label: "Four bedrooms, wide front", beds: 4, needs: ["back"],
    fits: (w, d) => w > 13 && w <= 17 && d >= 10.4 && d <= 14,
    make: (w, d) => {
      const f = clamp(d * 0.37, 3.9, 4.8), z3 = d - f, zh = z3 - 1.2, z1 = zh - 1.9, c = w * 0.4, p = w * 0.62, k = w * 0.27;
      return {
        rooms: [span("living", "living", 0, z3, w * 0.38, d), span("bed2", "bed", w * 0.38, z3, w * 0.68, d, 2), span("bed1", "bed", w * 0.68, z3, w, d, 1),
          span("dining", "dining", 0, z1, c, z3), span("hall", "hall", c, zh, w, z3), span("bath1", "bath", c, z1, p, zh), span("passage", "hall", p, z1, p + 1.15, zh), span("bath2", "bath", p + 1.15, z1, w, zh),
          span("kitchen", "kitchen", 0, 0, k, z1), span("bed3", "bed", k, 0, p, z1, 3), span("bed4", "bed", p, 0, w, z1, 4)],
        doors: [{ a: "dining", b: "living", at: "mid", open: true }, { a: "dining", b: "hall", at: "mid", open: true }, { a: "hall", b: "bed2", at: "start" }, { a: "hall", b: "bed1", at: "start" }, { a: "hall", b: "bath1", at: "start" }, { a: "hall", b: "passage", at: "mid", open: true },
          { a: "dining", b: "kitchen", at: "start" }, { a: "dining", b: "bed3", at: "end" }, { a: "passage", b: "bed4", at: "mid" }, { a: "bed4", b: "bath2", at: "end" }],
        entry: "dining", verandas: [{ room: "living", side: "front" }, { room: "bed1", side: "front" }, { room: "bed4", side: "back" }],
      };
    },
  },
  railway: {
    name: "railway", label: "Two bedrooms along a side passage", beds: 2, needs: ["side"],
    fits: (w, d) => w >= 5 && w <= 7.6 && d >= 13.6 && d <= 18.5,
    make: (w, d) => {
      const f = clamp(d * 0.28, 3.9, 4.8), L = d - f, bed = (L - 1.75 - 2.5) / 2, h = 1.2;
      return {
        rooms: [span("living", "living", 0, L, w, d), span("hall", "hall", 0, 0, h, L), span("bed1", "bed", h, L - bed, w, L, 1), span("bath1", "bath", h, L - bed - 1.75, w, L - bed), span("kitchen", "kitchen", h, bed, w, bed + 2.5), span("bed2", "bed", h, 0, w, bed, 2)],
        doors: [{ a: "hall", b: "living", at: "mid" }, { a: "hall", b: "bed1", at: "start" }, { a: "hall", b: "bath1", at: "mid" }, { a: "hall", b: "kitchen", at: "mid" }, { a: "hall", b: "bed2", at: "end" }],
        entry: "hall", verandas: [{ room: "living", side: "front" }, { room: "bed2", side: "back" }],
      };
    },
  },
  corner: {
    name: "corner", label: "Two bedrooms at the corner, long living room", beds: 2, needs: ["side"],
    fits: (w, d) => w >= 8.6 && w <= 12 && d >= 10.6 && d <= 13.5,
    make: (w, d) => {
      const a = w * 0.44, p = a + 1.15, f = clamp(d * 0.36, 3.8, 4.6), z3 = d - f, zb = z3 - 1.8, zk = clamp(d * 0.2, 2.2, 2.6);
      return {
        rooms: [span("dining", "dining", 0, 0, a, d * 0.4), span("living", "living", 0, d * 0.4, a, d), span("hall", "hall", a, 0, p, z3), span("bed1", "bed", a, z3, w, d, 1), span("bath1", "bath", p, zb, w, z3), span("bed2", "bed", p, zk, w, zb, 2), span("kitchen", "kitchen", p, 0, w, zk)],
        doors: [{ a: "dining", b: "living", at: "mid", open: true }, { a: "dining", b: "hall", at: "mid", open: true }, { a: "hall", b: "bed1", at: "mid" }, { a: "hall", b: "bath1", at: "end" }, { a: "hall", b: "bed2", at: "start" }, { a: "hall", b: "kitchen", at: "start" }],
        entry: "dining", verandas: [{ room: "bed1", side: "front" }],
      };
    },
  },
};
export const templateFor = (w: number, d: number, seed = 0, ok: (t: TemplateSpec) => boolean = () => true): TemplateSpec | null => {
  const fit = Object.values(templates).filter((t) => t.fits(w, d) && ok(t));
  return fit.length ? fit[seed % fit.length] : null;
};
