/**
 * Floor plans in metres, in the building's own axes: origin at its centre, +z towards the street.
 * Everything on screen (rooms, labels, areas, furniture, doors) is drawn from these numbers.
 */
export type RoomKey =
  | "living" | "dining" | "bed" | "kitchen" | "bath" | "hall" | "veranda" | "store" | "study"
  | "lobby" | "stair" | "duct" | "shop" | "godown" | "office" | "meeting" | "toilet" | "pantry"
  | "parking" | "guard" | "prayer" | "ablution" | "class" | "corridor" | "workshop" | "bare";

export interface Rect { x: number; z: number; w: number; d: number }
export interface Room extends Rect { id: string; key: RoomKey; n?: number; flat?: string }
export type Side = "n" | "s" | "e" | "w"; // north is -z, south +z, east +x, west -x, before the building is turned
export interface Door {
  a: string; b: string; x: number; z: number; axis: "x" | "z"; w: number;
  /** An archway without a leaf. */
  open: boolean;
  /** Room the leaf swings into, and which end of the opening holds the hinge. */
  into: string; hinge: 1 | -1;
  /** Roller shutter on a shop front. */
  shutter?: boolean;
}
export interface Win { room: string; side: Side; x: number; z: number; axis: "x" | "z"; w: number; sill: number; h: number; slider?: boolean }
export type ItemType =
  | "bed" | "cot" | "wardrobe" | "sofa" | "coffee" | "tv" | "table" | "desk" | "counter" | "fridge" | "wc" | "basin" | "shower"
  | "plant" | "shelf" | "shopcounter" | "goods" | "deskrow" | "meeting" | "car" | "motorbike" | "column" | "bench" | "blackboard"
  | "minbar" | "carpet" | "tap" | "machine" | "stairs" | "lift" | "chairs" | "bricks" | "washer" | "bookcase";
/** x and z are the centre. "face" is the way the front looks: 0 = +z, 1 = +x, 2 = -z, 3 = -x. */
export interface Item extends Rect { type: ItemType; room: string; face: 0 | 1 | 2 | 3; h: number }
export interface Flat { id: string; name: string; template: string; rooms: string[]; gross: Rect; notch?: Rect }
export interface FloorPlan { w: number; d: number; rooms: Room[]; doors: Door[]; windows: Win[]; items: Item[]; flats: Flat[]; notes?: string }

export const INNER_WALL = 0.13;
export const OUTER_WALL = 0.25;
export const EPS = 1e-4;
export const isHabitable = (k: RoomKey) => k === "living" || k === "bed" || k === "study";
/** Rooms that belong to a home, not to the shared stair and lift. */
export const isShared = (k: RoomKey) => k === "lobby" || k === "stair" || k === "duct";
