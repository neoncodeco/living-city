import type { FloorSpec, FloorUse } from "../plan/floors";
import { makeFloor } from "../plan/floors";
import { nodirparFloor } from "../plan/nodirpar";
import type { FloorPlan, Rect } from "../plan/types";
import { seeded } from "../world/registry";
import { houseNames, shopNames } from "./names";

/** The invented neighbourhood, in metres. +z is south, towards the river; +x is east. */
export const LAND = { x: 130, z0: -112, z1: 112 };
export const RIVER_HALF = 13;
/** Runs straight past the ghat steps in front of the tower. */
export const riverZ = (x: number) => 67 + 4.5 * Math.sin((Math.sign(x) * Math.max(0, Math.abs(x) - 18)) / 30);
export const PAVEMENT = 2.3;
export const GHAT = { x: 0, w: 24 };

export interface Street { axis: "x" | "z"; at: number; half: number; from: number; to: number; name: string }
export const streets: Street[] = [
  { axis: "x", at: -30, half: 5, from: -92, to: 90, name: "Station Road" },
  { axis: "x", at: -68, half: 4, from: -92, to: 90, name: "School Lane" },
  { axis: "x", at: 41, half: 4, from: -92, to: 90, name: "River Road" },
  { axis: "z", at: -88, half: 4, from: -72, to: 45, name: "West Lane" },
  { axis: "z", at: -33, half: 4.5, from: -72, to: 45, name: "Mosque Road" },
  { axis: "z", at: 33, half: 4.5, from: -72, to: 45, name: "Bazar Road" },
  { axis: "z", at: 86, half: 4, from: -72, to: 45, name: "East Lane" },
];
const r4 = (x0: number, z0: number, x1: number, z1: number): Rect => ({ x: x0, z: z0, w: x1 - x0, d: z1 - z0 });
/** Raised blocks with a pavement around them. Traffic circles each one. */
export const pads: (Rect & { id: string })[] = [
  { id: "nw", ...r4(-84, -64, -37.5, -35) }, { id: "nc", ...r4(-28.5, -64, 28.5, -35) }, { id: "ne", ...r4(37.5, -64, 82, -35) },
  { id: "w", ...r4(-84, -25, -37.5, 37) }, { id: "c", ...r4(-28.5, -25, 28.5, 37) }, { id: "e", ...r4(37.5, -25, 82, 37) },
];
export const PAD_RADIUS = 3;
/** Inside edge of the ring road; the land beyond it is one outer block. */
export const RING: Rect = r4(-92, -72, 90, 45);

export type BuildingKind = "nodirpar" | "oldhouse" | "walkup" | "narrow" | "apartment" | "highrise" | "brickhouse" | "shophouse" | "market" | "office" | "mosque" | "school" | "construction" | "shed" | "tinhouse";
export const kindNames: Record<BuildingKind, [string, string]> = {
  nodirpar: ["Apartment building", "অ্যাপার্টমেন্ট ভবন"], oldhouse: ["Old two-storey house", "পুরোনো দোতলা বাড়ি"], walkup: ["Walk-up flats", "সিঁড়িওয়ালা ফ্ল্যাটবাড়ি"], narrow: ["Narrow plot house", "সরু প্লটের বাড়ি"],
  apartment: ["Apartment building", "অ্যাপার্টমেন্ট ভবন"], highrise: ["High apartment building", "উঁচু অ্যাপার্টমেন্ট ভবন"], brickhouse: ["Exposed brick house", "ইটের বাড়ি"], shophouse: ["Flats above shops", "দোকানের ওপর ফ্ল্যাট"],
  market: ["Market building", "মার্কেট"], office: ["Office building", "অফিস ভবন"], mosque: ["Mosque", "মসজিদ"], school: ["School", "স্কুল"], construction: ["Building under construction", "নির্মাণাধীন ভবন"], shed: ["Tin-roof workshop", "টিনের কারখানা"], tinhouse: ["Tin-roof house", "টিনের বাড়ি"],
};
export type Turn = 0 | 1 | 2 | 3; // front looks south, east, north, west
export interface Building {
  index: number; id: string; kind: BuildingKind; name: string; nameBn: string; street: string;
  x: number; z: number; turn: Turn; w: number; d: number;
  /** Storeys, ground floor included. */
  storeys: number; floorHeight: number; groundHeight: number;
  perFloor: 1 | 2 | 4; template?: string;
  wall: string; trim: string; brick: boolean; grime: number; seed: number;
  shops: number[];
}

const palette = ["#cfae72", "#d8c39a", "#b9c7a8", "#a9bfae", "#e0dccf", "#d4cec0", "#d3aea2", "#c99c92", "#c4c9c4", "#b5c2c9", "#d9cdb4", "#bfae93"];
interface Mould { kind: BuildingKind; w: number; d: number; per: 1 | 2 | 4; storeys: [number, number]; template?: string; deep?: number }
const moulds: Record<string, Mould> = {
  oldhouse: { kind: "oldhouse", w: 12, d: 9.4, per: 1, storeys: [2, 2], template: "twoBed" },
  walkup2: { kind: "walkup", w: 18, d: 9.8, per: 2, storeys: [4, 6], template: "twoBed" },
  walkup1: { kind: "walkup", w: 10.8, d: 10.4, per: 1, storeys: [3, 5], template: "twoBed" },
  studio: { kind: "walkup", w: 17, d: 7.8, per: 2, storeys: [4, 5], template: "oneBed" },
  narrow: { kind: "narrow", w: 9.4, d: 15, per: 1, storeys: [4, 6], template: "railway" },
  apartment: { kind: "apartment", w: 23.4, d: 11.2, per: 2, storeys: [7, 10], template: "threeBed" },
  corner: { kind: "apartment", w: 22, d: 11, per: 2, storeys: [6, 9], template: "corner" },
  highrise: { kind: "highrise", w: 23, d: 22.6, per: 4, storeys: [11, 14], template: "corner" },
  brick: { kind: "brickhouse", w: 17.4, d: 10.8, per: 1, storeys: [4, 6], template: "fourBed" },
  shophouse: { kind: "shophouse", w: 17.6, d: 10.6, per: 2, storeys: [3, 5], template: "twoBed" },
  market: { kind: "market", w: 19.4, d: 10.6, per: 2, storeys: [2, 3] },
  office: { kind: "office", w: 21, d: 11, per: 2, storeys: [6, 9] },
  construction: { kind: "construction", w: 18, d: 10.8, per: 2, storeys: [7, 7], template: "threeBed" },
  shed: { kind: "shed", w: 11, d: 7.6, per: 1, storeys: [1, 1] },
  tinhouse: { kind: "tinhouse", w: 10, d: 7.2, per: 1, storeys: [1, 1], template: "oneBed" },
};

const list: Building[] = [];
const rnd = seeded(7103);
let house = 0, shop = 0;
function put(m: Mould, x: number, z: number, turn: Turn, street: string, over: Partial<Building> = {}) {
  const index = list.length, seed = Math.floor(rnd() * 1e6);
  const storeys = m.storeys[0] + Math.floor(rnd() * (m.storeys[1] - m.storeys[0] + 1));
  const [en, bn] = m.kind === "shed" ? ["Workshop", "কারখানা"] : houseNames[house++ % houseNames.length];
  const again = Math.floor((house - 1) / houseNames.length), digits = (n: number) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
  // Markets, offices and workshops are named by their first word and what they are
  const label = { market: ["Market", "মার্কেট"], office: ["Tower", "টাওয়ার"] }[m.kind as "market" | "office"];
  const b: Building = {
    index, id: `b${index}`, kind: m.kind, name: label ? `${en.split(" ")[0]} ${label[0]}` : m.kind === "shed" ? `${en} ${index}` : again ? `${en} ${again + 1}` : en, nameBn: label ? `${bn.split(" ")[0]} ${label[1]}` : m.kind === "shed" ? `${bn} ${digits(index)}` : again ? `${bn} ${digits(again + 1)}` : bn, street, x, z, turn, w: m.w, d: m.d, storeys,
    floorHeight: 3.05, groundHeight: ["shophouse", "market", "office"].includes(m.kind) ? 3.7 : ["apartment", "highrise"].includes(m.kind) ? 3 : 3.2, perFloor: m.per, template: m.template,
    wall: palette[Math.floor(rnd() * palette.length)], trim: rnd() > 0.5 ? "#e6e2d6" : "#cfcabd", brick: m.kind === "brickhouse" || (m.kind === "walkup" && rnd() > 0.8), grime: 0.35 + rnd() * 0.65, seed, shops: [], ...over,
  };
  if (["shophouse", "market", "office"].includes(b.kind)) for (let i = 0; i < 6; i++) b.shops.push(shop++ % shopNames.length);
  list.push(b);
  return b;
}
/** Buildings side by side along one street, each on its own uneven plot. */
function row(names: string[], o: { turn: Turn; line: number; from: number; to: number; street: string; back?: number }) {
  let at = o.from;
  for (const n of names) {
    const m = moulds[n], gap = 1.3 + rnd() * 1.2, setback = rnd() * (o.back ?? 0.9);
    if (at + m.w > o.to + 0.01) continue;
    const mid = at + m.w / 2, deep = m.d / 2 + setback;
    const [x, z] = o.turn === 0 ? [mid, o.line - deep] : o.turn === 2 ? [mid, o.line + deep] : o.turn === 1 ? [o.line - deep, mid] : [o.line + deep, mid];
    put(m, x, z, o.turn, o.street);
    at += m.w + gap;
  }
}

list.push({ index: 0, id: "nodirpar", kind: "nodirpar", name: "Nodirpar", nameBn: "নদীরপাড়", street: "River Road", x: 0, z: 0, turn: 0, w: 28, d: 20, storeys: 11, floorHeight: 3.2, groundHeight: 4.4, perFloor: 4, wall: "#95543f", trim: "#d9d3c5", brick: true, grime: 0.12, seed: 5, shops: [] });

const P = PAVEMENT + 0.25;
// Between Station Road and School Lane
row(["shophouse", "walkup1", "oldhouse"], { turn: 0, line: -35 - P, from: -81, to: -39.5, street: "Station Road" });
row(["walkup2", "oldhouse", "walkup1"], { turn: 2, line: -64 + P, from: -81, to: -39.5, street: "School Lane" });
row(["office", "market"], { turn: 0, line: -35 - P, from: -25, to: 26, street: "Station Road", back: 0.3 });
row(["walkup1", "corner", "oldhouse"], { turn: 2, line: -64 + P, from: -25, to: 26, street: "School Lane", back: 0.3 });
row(["shophouse", "market"], { turn: 0, line: -35 - P, from: 40, to: 79.7, street: "Station Road", back: 0.3 });
row(["construction", "brick"], { turn: 2, line: -64 + P, from: 40, to: 79.7, street: "School Lane", back: 0.3 });
// West of the tower: shops, the mosque and the school
row(["market", "shophouse"], { turn: 2, line: -25 + P, from: -81, to: -39.5, street: "Station Road" });
put({ kind: "mosque", w: 19, d: 16, per: 1, storeys: [2, 2] }, -37.5 - P - 8 - 1, 3, 1, "Mosque Road", { name: "River Road Mosque", nameBn: "রিভার রোড মসজিদ", wall: "#e4e4d8", trim: "#6f9a86", floorHeight: 3.6, groundHeight: 3.9, grime: 0.3 });
row(["narrow", "oldhouse"], { turn: 3, line: -84 + P, from: -9, to: 17, street: "West Lane" });
put({ kind: "school", w: 33, d: 9.6, per: 1, storeys: [3, 3] }, -60.5, 20.6, 0, "River Road", { name: "Riverside School", nameBn: "রিভারসাইড স্কুল", wall: "#c98f6a", trim: "#ece6d6", floorHeight: 3.3, groundHeight: 3.4 });
// East of the tower: the bazar
row(["shophouse", "market"], { turn: 2, line: -25 + P, from: 40, to: 81, street: "Station Road" });
row(["walkup1", "narrow", "oldhouse", "narrow"], { turn: 3, line: 37.5 + P, from: -8, to: 35, street: "Bazar Road" });
row(["walkup2", "walkup1", "walkup1"], { turn: 1, line: 82 - P, from: -8, to: 35, street: "East Lane" });
// Around the ring road
row(["apartment", "walkup1", "walkup2", "brick", "narrow", "corner"], { turn: 1, line: -92 - P, from: -72, to: 44, street: "West Lane", back: 2 });
row(["apartment", "walkup2", "corner", "oldhouse", "brick", "studio"], { turn: 3, line: 90 + P, from: -72, to: 46, street: "East Lane", back: 2 });
row(["walkup2", "highrise", "narrow", "apartment", "walkup1", "highrise", "corner", "oldhouse", "highrise", "walkup2"], { turn: 0, line: -72 - P, from: -90, to: 90, street: "School Lane", back: 1.6 });
row(["shed", "tinhouse", "tinhouse", "shed", "tinhouse", "shed"], { turn: 1, line: -115, from: -66, to: 42, street: "West Lane", back: 0.8 });
row(["tinhouse", "shed", "tinhouse", "tinhouse", "shed", "tinhouse"], { turn: 3, line: 112.5, from: -68, to: 42, street: "East Lane", back: 0.8 });
// Across the river
row(["tinhouse", "shed", "tinhouse", "tinhouse", "oldhouse", "tinhouse", "shed", "tinhouse", "tinhouse", "tinhouse"], { turn: 2, line: 91, from: -118, to: 122, street: "South bank", back: 5 });

export const buildings: readonly Building[] = list;
export const buildingById = (id: string | null) => list.find((b) => b.id === id) ?? null;

const quarter = (t: Turn) => [[1, 0], [0, 1], [-1, 0], [0, -1]][t]; // cos, sin
/** Building coordinates to the neighbourhood's. */
export function toWorld(b: Pick<Building, "x" | "z" | "turn">, x: number, z: number): [number, number] {
  const [c, s] = quarter(b.turn);
  return [b.x + x * c + z * s, b.z - x * s + z * c];
}
export const frontOf = (b: Pick<Building, "turn">): [number, number] => { const [c, s] = quarter(b.turn); return [s, c]; };
export function footprint(b: Building, grow = 0): Rect {
  const side = b.turn % 2 === 1, w = (side ? b.d : b.w) + 2 * grow, d = (side ? b.w : b.d) + 2 * grow;
  return { x: b.x - w / 2, z: b.z - d / 2, w, d };
}
export const floorY = (b: Building, floor: number) => (floor === 0 ? 0 : b.groundHeight + (floor - 1) * b.floorHeight) + 0.15;
/** Low floors rise as they slide out, so that they pass over the street, its cables and its traffic. */
export const CLEAR_HEIGHT = 9.4;
export const drawerRise = (b: Building, floor: number) => Math.max(0, CLEAR_HEIGHT - floorY(b, floor));
export const heightOf = (b: Building) => floorY(b, b.storeys) + (b.kind === "shed" || b.kind === "tinhouse" ? 1.6 : 1);

export function floorUse(b: Building, floor: number): FloorUse {
  if (b.kind === "mosque") return "prayer";
  if (b.kind === "school") return "school";
  if (b.kind === "shed") return "workshop";
  if (b.kind === "construction") return "bare";
  if (floor === 0 && (b.kind === "apartment" || b.kind === "highrise" || b.kind === "nodirpar")) return "parking";
  if (b.kind === "market") return floor < 2 ? "shops" : "office";
  if (b.kind === "office") return floor === 0 ? "shops" : "office";
  if (floor === 0 && b.kind === "shophouse") return "shops";
  return "flats";
}
export const floorSpec = (b: Building, floor: number): FloorSpec => ({ w: b.w, d: b.d, use: floorUse(b, floor), perFloor: b.perFloor, template: b.template, seed: b.seed, floor });

const plans = new Map<string, FloorPlan>();
/** Plans repeat from floor to floor, so each different one is worked out once. */
export function planOf(b: Building, floor: number): FloorPlan {
  const spec = floorSpec(b, floor), key = `${b.w}|${b.d}|${b.perFloor}|${b.template}|${b.kind === "nodirpar"}|${spec.use}|${spec.use === "flats" ? floor : 0}|${b.template ? "" : b.seed}`;
  if (!plans.has(key)) plans.set(key, b.kind === "nodirpar" && floor > 0 ? nodirparFloor(floor) : makeFloor(spec));
  return plans.get(key)!;
}
export const homesIn = (b: Building) => Array.from({ length: b.storeys }, (_, f) => f).filter((f) => floorUse(b, f) === "flats").length * b.perFloor;
export function floorName(floor: number, bn = false): string {
  if (bn) return floor === 0 ? "নিচতলা" : `${floor}${["", "ম", "য়", "য়", "র্থ", "ম", "ষ্ঠ", "ম", "ম", "ম", "ম"][floor] ?? "তম"} তলা`.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);
  if (floor === 0) return "Ground floor";
  const s = floor % 10 === 1 && floor !== 11 ? "st" : floor % 10 === 2 && floor !== 12 ? "nd" : floor % 10 === 3 && floor !== 13 ? "rd" : "th";
  return `${floor}${s} floor`;
}
