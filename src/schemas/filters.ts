import { z } from "zod";
import type { UnitView } from "./property";

export const unitFiltersSchema = z.object({
  status: z.enum(["any", "available"]).default("any"),
  beds: z.number().int().min(0).default(0),
  facing: z.enum(["any", "south", "north"]).default("any"),
  maxPrice: z.number().int().positive().nullable().default(null),
});
export type UnitFilters = z.infer<typeof unitFiltersSchema>;
export const noFilters: UnitFilters = { status: "any", beds: 0, facing: "any", maxPrice: null };

export function matchesFilters(unit: UnitView, f: UnitFilters): boolean {
  if (f.status === "available" && unit.status !== "available") return false;
  if (f.beds && unit.beds < f.beds) return false;
  if (f.facing !== "any" && !unit.facing.startsWith(f.facing)) return false;
  // A unit without a public price cannot be said to fit a budget.
  if (f.maxPrice !== null && (unit.priceBdt === null || unit.priceBdt > f.maxPrice)) return false;
  return true;
}
