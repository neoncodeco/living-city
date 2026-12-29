import { roomName, thingName } from "@/i18n/rooms";
import { compass } from "@/i18n/rooms";
import { translate, type Locale } from "@/i18n/messages";
import { formatInt } from "@/lib/format";
import { floorUse, planOf, type Building } from "@/three/city/district";
import type { FloorPlan, Room } from "@/three/plan/types";

/** What a floor holds, in words, counted from its plan. */
export function floorHolds(b: Building, floor: number, locale: Locale): string {
  const use = floorUse(b, floor), plan = planOf(b, floor), n = (v: number) => formatInt(v, locale);
  if (use === "flats") return plan.flats.length === 1 ? translate(locale, "u_flat1") : translate(locale, "u_flats", { n: n(plan.flats.length) });
  if (use === "shops") return translate(locale, "u_shops", { n: n(plan.rooms.filter((r) => r.key === "shop").length) });
  if (use === "school") return translate(locale, "u_school", { n: n(plan.rooms.filter((r) => r.key === "class").length) });
  return translate(locale, `u_${use}`);
}
export function roofHolds(b: Building, locale: Locale): string {
  return translate(locale, b.kind === "shed" || b.kind === "tinhouse" ? "rf_tin" : b.kind === "construction" ? "rf_bare" : b.kind === "mosque" ? "rf_dome" : b.kind === "nodirpar" ? "rf_garden" : "rf_open");
}
/** Which way a room looks, read from its windows or its open side. */
export function looksTo(b: Building, plan: FloorPlan, room: Room, locale: Locale): string {
  const list = [...new Set(plan.windows.filter((w) => w.room === room.id).map((w) => compass(w.side, b.turn, locale)))];
  if (room.key === "veranda") {
    const free = ([["s", room.z + room.d >= plan.d / 2 - 0.02], ["n", room.z <= -plan.d / 2 + 0.02], ["e", room.x + room.w >= plan.w / 2 - 0.02], ["w", room.x <= -plan.w / 2 + 0.02]] as const).find(([, on]) => on);
    return free ? translate(locale, "verandaTo", { sides: compass(free[0], b.turn, locale) }) : "";
  }
  return list.length ? translate(locale, "windowsTo", { sides: list.join(", ") }) : translate(locale, "noWindow");
}
export function holds(plan: FloorPlan, room: Room, locale: Locale): string {
  const names = [...new Set(plan.items.filter((i) => i.room === room.id).map((i) => thingName(i.type, locale)).filter((v) => v !== null))];
  return names.length ? translate(locale, "inside", { things: names.join(", ") }) : "";
}
export { roomName };
