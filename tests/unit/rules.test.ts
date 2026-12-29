import { describe, expect, it } from "vitest";
import { demoProject } from "@/db/demo-data";
import { errorText, messages, translate } from "@/i18n/messages";
import { dhakaHour, dhakaToday, formatHour } from "@/lib/dhaka-time";
import { formatBdt, formatInt, pricePerSqft } from "@/lib/format";
import { monthlyInstalment } from "@/lib/loan";
import { createRateLimiter } from "@/lib/rate-limit";
import { canSetPrice, canSetStatus } from "@/auth/permissions";
import { bookingSchema } from "@/schemas/booking";
import { matchesFilters, noFilters } from "@/schemas/filters";
import { objectNameSchema, projectViewSchema, publishableProjectSchema, unitUpdateSchema } from "@/schemas/property";
import { homeOpen, inTheWay, shotFor, tourShots, type ViewInput } from "@/three/camera/views";
import { buildings, floorUse, heightOf, planOf } from "@/three/city/district";
import { emptySky, skyAt, sunDirection } from "@/three/world/sky";

describe("prices", () => {
  it("shows whole taka as crore and lakh", () => {
    expect(formatBdt(12_500_000)).toBe("৳1.25 crore");
    expect(formatBdt(10_000_000)).toBe("৳1 crore");
    expect(formatBdt(8_500_000)).toBe("৳85 lakh");
    expect(formatBdt(75_000)).toBe("৳75,000");
    expect(formatBdt(null)).toBe("Call for price");
    expect(formatBdt(12_500_000, "bn")).toBe("৳১.২৫ কোটি");
  });
  it("groups digits the South Asian way", () => expect(formatInt(12_500_000)).toBe("1,25,00,000"));
  it("works out price per sqft", () => {
    expect(pricePerSqft(15_000_000, 1500)).toBe(10_000);
    expect(pricePerSqft(null, 1500)).toBeNull();
  });
  it("estimates a loan", () => {
    expect(monthlyInstalment(1_000_000, 12, 10)).toBe(14_347);
    expect(monthlyInstalment(1_200_000, 0, 10)).toBe(10_000);
    expect(monthlyInstalment(0, 12, 10)).toBe(0);
  });
});

describe("filters", () => {
  const units = demoProject.units;
  it("keeps everything by default", () => expect(units.every((u) => matchesFilters(u, noFilters))).toBe(true));
  it("combines rules", () => {
    const f = { status: "available" as const, beds: 3, facing: "south" as const, maxPrice: 15_500_000 };
    const found = units.filter((u) => matchesFilters(u, f));
    expect(found.length).toBeGreaterThan(0);
    for (const u of found) {
      expect(u.status).toBe("available");
      expect(u.beds).toBeGreaterThanOrEqual(3);
      expect(u.facing).toMatch(/^south/);
      expect(u.priceBdt).toBeLessThanOrEqual(15_500_000);
    }
  });
  it("leaves unpriced flats out of a budget search", () => {
    expect(units.filter((u) => u.priceBdt === null).some((u) => matchesFilters(u, { ...noFilters, maxPrice: 90_000_000 }))).toBe(false);
  });
});

describe("booking", () => {
  const good = { name: "Test Visitor", phone: "01712-345678", visitDate: "2999-01-15", slot: "10:00", consent: true };
  const fails = (change: object) => bookingSchema.safeParse({ ...good, ...change }).success === false;
  it("accepts a request and stores one phone format", () => {
    for (const phone of ["01712345678", "+880 1712 345678", "8801712345678"]) expect(bookingSchema.parse({ ...good, phone }).phone).toBe("+8801712345678");
  });
  it("refuses bad input", () => {
    expect(fails({ phone: "12345" })).toBe(true);
    expect(fails({ visitDate: "2001-01-01" })).toBe(true);
    expect(fails({ visitDate: "2999-02-31" })).toBe(true);
    expect(fails({ consent: false })).toBe(true);
    expect(fails({ slot: "03:00" })).toBe(true);
    expect(fails({ name: " " })).toBe(true);
  });
  it("answers with messages that exist in both languages", () => {
    const issues = bookingSchema.safeParse({ ...good, name: "", phone: "1", visitDate: "", consent: false }).error!.issues.map((i) => i.message);
    expect(issues.length).toBeGreaterThanOrEqual(4);
    for (const m of issues) { expect(errorText("en", m)).not.toBe(m); expect(errorText("bn", m)).toMatch(/[\u0980-\u09ff]/); }
  });
  it("limits repeats, then lets them through later", () => {
    const allow = createRateLimiter(2, 1000);
    expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2), allow("a", 1500)]).toEqual([true, true, false, true, true]);
  });
});

describe("property rules", () => {
  it("accepts the demo data and its object names", () => {
    expect(projectViewSchema.safeParse(demoProject).success).toBe(true);
    expect(new Set(demoProject.units.map((u) => u.objectName)).size).toBe(40);
    expect(objectNameSchema.safeParse("A_07_7B").success).toBe(true);
    expect(objectNameSchema.safeParse("7B").success).toBe(false);
  });
  it("blocks publishing without approval details", () => {
    expect(publishableProjectSchema.safeParse({ registrationNo: "x", approvalNo: " ", approvalDate: "x" }).success).toBe(false);
  });
  it("reads admin prices as whole taka", () => {
    const unitId = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";
    expect(unitUpdateSchema.parse({ unitId, status: "sold", priceBdt: "1,25,00,000" }).priceBdt).toBe(12_500_000);
    expect(unitUpdateSchema.parse({ unitId, status: "sold", priceBdt: "" }).priceBdt).toBeNull();
    for (const priceBdt of ["1.25 crore", "-5", "10.5"]) expect(unitUpdateSchema.safeParse({ unitId, status: "sold", priceBdt }).success).toBe(false);
    expect(unitUpdateSchema.safeParse({ unitId, status: "reserved", priceBdt: "1" }).success).toBe(false);
  });
  it("lets sales staff change status but not price", () => {
    expect([canSetStatus("sales"), canSetPrice("sales"), canSetPrice("editor"), canSetPrice("owner")]).toEqual([true, false, true, true]);
  });
});

describe("time and light", () => {
  it("uses Dhaka time everywhere", () => {
    expect(dhakaHour(new Date("2026-01-01T20:30:00Z"))).toBe(2.5);
    expect(dhakaToday(new Date("2026-01-01T20:30:00Z"))).toBe("2026-01-02");
    expect(formatHour(0)).toBe("12:00 am");
    expect(formatHour(13.5)).toBe("1:30 pm");
    expect(formatHour(16.25, true)).toBe("বিকেল ৪:১৫");
  });
  it("moves the sun from east to south to west", () => {
    expect(sunDirection(8).x).toBeGreaterThan(0.5);
    expect(sunDirection(12).z).toBeGreaterThan(0.3);
    expect(sunDirection(16).x).toBeLessThan(-0.5);
  });
  it("has a valid sky at every hour", () => {
    for (let h = 0; h <= 24; h += 0.25) {
      const s = skyAt(h, 0, emptySky());
      expect(Number.isFinite(s.sunI + s.hemi + s.night + s.dir.y)).toBe(true);
      expect(s.dir.y).toBeGreaterThan(0);
    }
    expect(skyAt(22, 0, emptySky()).night).toBe(1);
    expect(skyAt(12, 0, emptySky()).night).toBe(0);
  });
});

describe("camera", () => {
  const at: ViewInput = { project: demoProject, view: "district", tour: 0, building: null, floor: null, flat: null, room: null, mode: "model", hourOverride: 9 };
  const sound = (v: ViewInput) => { const s = shotFor(v); expect([...s.pos, ...s.target, s.fov, s.focus].every(Number.isFinite)).toBe(true); return s; };
  it("slides a floor out during the tour, and only then", () => {
    expect([0, 1, 2, 3, 4].map(homeOpen)).toEqual([0, 0, 0, 1, 1]);
    expect(tourShots(demoProject, 9)).toHaveLength(6);
    for (let p = 0; p <= 5; p += 0.05) sound({ ...at, view: "tour", tour: p });
  });
  it("has a place to stand for every building, floor, flat and room", () => {
    for (const b of buildings) {
      const over = sound({ ...at, building: b.id });
      expect(over.pos[1]).toBeGreaterThan(heightOf(b) * 0.5);
      for (let floor = 0; floor < b.storeys; floor++) {
        const plan = planOf(b, floor), flats = floorUse(b, floor) === "flats" ? plan.flats.map((f) => f.id) : [null];
        for (const flat of flats) for (const mode of ["model", "plan"] as const) sound({ ...at, building: b.id, floor, flat, mode });
        for (const r of plan.rooms) sound({ ...at, building: b.id, floor, flat: r.flat ?? null, room: r.id, mode: "walk" });
      }
    }
  });
  it("lowers what stands in the way, never the building itself", () => {
    let lowered = 0;
    for (const b of buildings) { const low = inTheWay(shotFor({ ...at, building: b.id, floor: Math.min(1, b.storeys - 1) })); expect(low.has(b.id)).toBe(false); lowered += low.size; }
    expect(lowered).toBeGreaterThan(buildings.length);
  });
  it("frames the other pages", () => { for (const view of ["district", "compare", "rest"] as const) sound({ ...at, view }); });
});

describe("languages", () => {
  it("has the same placeholders in English and Bangla", () => {
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const k of Object.keys(messages.en) as (keyof typeof messages.en)[]) expect(holes(messages.bn[k]), k).toBe(holes(messages.en[k]));
    for (const [k, v] of Object.entries(messages.bn)) expect(v, k).toMatch(/[\u0980-\u09ff]/);
    expect(translate("en", "flat", { code: "7A" })).toBe("Flat 7A");
  });
});
