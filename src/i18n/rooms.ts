import type { ItemType, Room, RoomKey, Side } from "@/three/plan/types";
import { toBanglaDigits } from "@/lib/format";
import type { Locale } from "./messages";

const names: Record<RoomKey, [string, string]> = {
  living: ["Living", "বসার ঘর"], dining: ["Dining", "খাবার ঘর"], bed: ["Bed", "শোবার ঘর"], kitchen: ["Kitchen", "রান্নাঘর"], bath: ["Bath", "বাথরুম"], hall: ["Hall", "প্যাসেজ"], veranda: ["Veranda", "বারান্দা"], store: ["Store", "স্টোর"], study: ["Study", "পড়ার ঘর"],
  lobby: ["Landing", "ল্যান্ডিং"], stair: ["Stairs", "সিঁড়ি"], duct: ["Lift and duct", "লিফট ও ডাক্ট"], shop: ["Shop", "দোকান"], godown: ["Stock room", "গুদাম"], office: ["Office", "অফিস"], meeting: ["Meeting room", "সভাকক্ষ"], toilet: ["Toilet", "টয়লেট"], pantry: ["Pantry", "প্যান্ট্রি"],
  parking: ["Parking", "পার্কিং"], guard: ["Guard room", "গার্ড রুম"], prayer: ["Prayer hall", "নামাজের ঘর"], ablution: ["Wudu area", "ওজুখানা"], class: ["Classroom", "শ্রেণিকক্ষ"], corridor: ["Corridor", "করিডোর"], workshop: ["Workshop", "কারখানা"], bare: ["Unfinished floor", "অসমাপ্ত তলা"],
};
export function roomName(r: Pick<Room, "key" | "n" | "id">, locale: Locale): string {
  const base = names[r.key][locale === "bn" ? 1 : 0], n = r.n ?? (r.key === "bath" ? Number(r.id.at(-1)) || undefined : undefined);
  return n ? `${base} ${locale === "bn" ? toBanglaDigits(String(n)) : n}` : base;
}
const things: Partial<Record<ItemType, [string, string]>> = {
  bed: ["bed", "খাট"], cot: ["single bed", "ছোট খাট"], wardrobe: ["wardrobe", "আলমারি"], sofa: ["sofa", "সোফা"], coffee: ["low table", "সেন্টার টেবিল"], tv: ["TV unit", "টিভি"], table: ["dining table", "খাবার টেবিল"], desk: ["desk", "ডেস্ক"], counter: ["counter with sink and hob", "সিঙ্ক ও চুলাসহ কাউন্টার"], fridge: ["fridge", "ফ্রিজ"],
  wc: ["toilet", "কমোড"], basin: ["basin", "বেসিন"], shower: ["shower", "শাওয়ার"], plant: ["plant", "গাছ"], shelf: ["shelves", "তাক"], bookcase: ["bookcase", "বইয়ের তাক"], washer: ["washing machine", "ওয়াশিং মেশিন"], shopcounter: ["sales counter", "কাউন্টার"], goods: ["stock", "মালপত্র"], deskrow: ["work desks", "কাজের ডেস্ক"], meeting: ["meeting table", "মিটিং টেবিল"],
  car: ["cars", "গাড়ি"], motorbike: ["motorbikes", "মোটরসাইকেল"], column: ["columns", "কলাম"], bench: ["benches", "বেঞ্চ"], blackboard: ["blackboard", "ব্ল্যাকবোর্ড"], minbar: ["minbar", "মিম্বার"], carpet: ["prayer rows", "কাতার"], tap: ["taps", "কল"], machine: ["machines", "মেশিন"], bricks: ["bricks", "ইট"],
};
export const thingName = (t: ItemType, locale: Locale) => things[t]?.[locale === "bn" ? 1 : 0] ?? null;
const winds: [string, string][] = [["south", "দক্ষিণ"], ["east", "পূর্ব"], ["north", "উত্তর"], ["west", "পশ্চিম"]];
/** Compass name of a wall once the building has been turned to its street. */
export const compass = (side: Side, turn: number, locale: Locale) => winds[({ s: 0, e: 1, n: 2, w: 3 }[side] + turn) % 4][locale === "bn" ? 1 : 0];
