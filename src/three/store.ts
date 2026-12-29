import { create } from "zustand";
import { noFilters, type UnitFilters } from "@/schemas/filters";
import type { ProjectView, UnitView } from "@/schemas/property";
import { dhakaHour } from "@/lib/dhaka-time";
import { buildingById, floorUse, planOf, type Building } from "./city/district";

export type DeviceLevel = "high" | "medium" | "light";
/** Which place the page wants to show. */
export type ViewKind = "tour" | "district" | "compare" | "rest";
export type LookMode = "model" | "plan" | "walk";
export const SHORTLIST_LIMIT = 3;
export const TOUR_STOPS = 6;

interface WorldState {
  project: ProjectView | null;
  view: ViewKind;
  /** 0 to 5, one whole step per stop of the tour. */
  tour: number;
  building: string | null; floor: number | null; flat: string | null; room: string | null; mode: LookMode;
  hover: string | null;
  filters: UnitFilters;
  /** Null follows the real clock in Dhaka. */
  hourOverride: number | null;
  rain: boolean;
  shortlist: string[];
  level: DeviceLevel | null;
  reducedMotion: boolean;
  /** Traffic, people, trees and water. The camera still moves when this is off. */
  moving: boolean;
  /** False while the model is scrolled out of sight. */
  onScreen: boolean;
  /** Phones: true after "Turn the model", so one finger turns it instead of scrolling. */
  exploring: boolean;
  introDone: boolean;
  resetCount: number;
  zoom: number;
  /** True when moving scenes stay below about 20 frames a second. */
  slow: boolean;

  setProject(p: ProjectView | null): void;
  /** Puts the whole selection in place at once, as a page does when it opens. */
  show(view: ViewKind, at?: Partial<Pick<WorldState, "building" | "floor" | "flat" | "room" | "mode">>): void;
  setTour(p: number): void;
  pickBuilding(id: string | null): void;
  pickFloor(floor: number | null): void;
  pickFlat(flat: string | null): void;
  pickRoom(room: string | null): void;
  setMode(mode: LookMode): void;
  setHover(id: string | null): void;
  setFilters(f: Partial<UnitFilters>): void;
  setHour(hour: number | null): void;
  setRain(on: boolean): void;
  toggleShortlist(code: string): void;
  setShortlist(codes: string[]): void;
  setLevel(level: DeviceLevel): void;
  reportSlow(): void;
  setReducedMotion(on: boolean): void;
  setMoving(on: boolean): void;
  setOnScreen(on: boolean): void;
  setExploring(on: boolean): void;
  finishIntro(): void;
  resetView(): void;
  zoomBy(factor: number): void;
}
const fresh = (s: WorldState) => ({ zoom: 1, resetCount: s.resetCount + 1 });

export const useWorld = create<WorldState>((set) => ({
  project: null, view: "tour", tour: 0,
  building: null, floor: null, flat: null, room: null, mode: "model", hover: null,
  filters: noFilters, hourOverride: null, rain: false, shortlist: [], level: null,
  reducedMotion: false, moving: true, onScreen: true, exploring: false, introDone: false, resetCount: 0, zoom: 1, slow: false,

  setProject: (project) => set({ project }),
  show: (view, at = {}) => set((s) => ({ view, building: null, floor: null, flat: null, room: null, mode: "model", hover: null, exploring: false, ...at, ...fresh(s) })),
  setTour: (tour) => set({ tour }),
  pickBuilding: (building) => set((s) => ({ building, floor: null, flat: null, room: null, mode: "model", hover: null, ...fresh(s) })),
  // A floor with a single home opens that home at once
  pickFloor: (floor) => set((s) => ({ floor, flat: onlyFlat(s.building, floor), room: null, mode: s.mode === "plan" && floor !== null ? "plan" : "model", ...fresh(s) })),
  pickFlat: (flat) => set((s) => ({ flat, room: null, mode: s.mode === "walk" ? "model" : s.mode, ...fresh(s) })),
  // Choosing a room means standing in it, unless the plan is open.
  pickRoom: (room) => set((s) => ({ room, mode: room === null ? "model" : s.mode === "plan" ? "plan" : "walk", ...fresh(s) })),
  setMode: (mode) => set((s) => ({ mode, room: mode === "walk" && !s.room ? firstRoom(s) : s.room, ...fresh(s) })),
  setHover: (hover) => set((s) => (s.hover === hover ? s : { hover })),
  setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
  setHour: (hourOverride) => set({ hourOverride }),
  setRain: (rain) => set({ rain }),
  toggleShortlist: (code) => set((s) => ({ shortlist: s.shortlist.includes(code) ? s.shortlist.filter((c) => c !== code) : [...s.shortlist, code].slice(-SHORTLIST_LIMIT) })),
  setShortlist: (codes) => set({ shortlist: codes.slice(0, SHORTLIST_LIMIT) }),
  setLevel: (level) => set({ level, slow: false }),
  reportSlow: () => set((s) => (s.level === "high" ? { level: "medium" } : { slow: true })),
  setReducedMotion: (reducedMotion) => set((s) => ({ reducedMotion, moving: reducedMotion ? false : s.moving })),
  setMoving: (moving) => set({ moving }),
  setOnScreen: (onScreen) => set((s) => (s.onScreen === onScreen ? s : { onScreen })),
  setExploring: (exploring) => set({ exploring }),
  finishIntro: () => set({ introDone: true }),
  resetView: () => set((s) => fresh(s)),
  zoomBy: (f) => set((s) => ({ zoom: Math.min(1.7, Math.max(0.5, s.zoom * f)) })),
}));

export const findUnit = (project: ProjectView | null, code: string | null): UnitView | null => project?.units.find((u) => u.code === code) ?? null;
/** The available flat that the tour opens: the middle one with a river-side veranda. */
export function featuredUnit(project: ProjectView | null): UnitView | null {
  const open = project?.units.filter((u) => u.status === "available" && u.facing === "south-west") ?? [];
  return open[Math.floor(open.length / 2)] ?? project?.units.find((u) => u.status === "available") ?? null;
}
export const currentHour = (override: number | null) => override ?? dhakaHour();
export const roomsOf = (b: Building, floor: number, flat: string | null) => planOf(b, floor).rooms.filter((r) => (flat ? r.flat === flat : floorUse(b, floor) !== "flats"));
function onlyFlat(building: string | null, floor: number | null): string | null {
  const b = buildingById(building), flats = b && floor !== null ? planOf(b, floor).flats : [];
  return flats.length === 1 ? flats[0].id : null;
}
function firstRoom(s: Pick<WorldState, "building" | "floor" | "flat">): string | null {
  const b = buildingById(s.building);
  if (!b || s.floor === null) return null;
  const list = roomsOf(b, s.floor, s.flat);
  return (list.find((r) => r.key === "living") ?? list[0])?.id ?? null;
}
