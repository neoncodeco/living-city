import { z } from "zod";

export const unitStatusSchema = z.enum(["available", "booked", "sold"]);
export type UnitStatus = z.infer<typeof unitStatusSchema>;

export const facingSchema = z.enum(["south-west", "south-east", "north-west", "north-east"]);
export type Facing = z.infer<typeof facingSchema>;

/** The 3D object name and the database share this code: building_floor_unit. */
export const objectNameSchema = z.string().regex(/^[A-Z]_\d{2}_\d{1,2}[A-Z]$/);

export const unitViewSchema = z.object({
  id: z.string(),
  code: z.string(),
  objectName: objectNameSchema,
  floor: z.number().int().positive(),
  facing: facingSchema,
  status: unitStatusSchema,
  priceBdt: z.number().int().positive().nullable(),
  typeName: z.string(),
  layout: z.enum(["A", "B"]),
  sizeSqft: z.number().int().positive(),
  beds: z.number().int().nonnegative(),
  baths: z.number().int().nonnegative(),
  balconies: z.number().int().nonnegative(),
});
export type UnitView = z.infer<typeof unitViewSchema>;

export const projectViewSchema = z.object({
  slug: z.string(),
  name: z.string(),
  nameBn: z.string(),
  address: z.string(),
  status: z.enum(["upcoming", "ongoing", "ready"]),
  storeys: z.number().int(),
  landKatha: z.number().nullable(),
  handoverDate: z.string(),
  registrationNo: z.string(),
  approvalNo: z.string(),
  approvalDate: z.string(),
  facilities: z.array(z.string()),
  isDemo: z.boolean(),
  units: z.array(unitViewSchema),
});
export type ProjectView = z.infer<typeof projectViewSchema>;

/** A project may only go public with its legal details filled in. */
export const publishableProjectSchema = z.object({
  registrationNo: z.string().trim().min(1),
  approvalNo: z.string().trim().min(1),
  approvalDate: z.string().trim().min(1),
});

export const unitUpdateSchema = z.object({
  unitId: z.uuid(),
  status: unitStatusSchema,
  /** Empty means "Call for price". Whole taka only. */
  priceBdt: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? Number(v.replaceAll(",", "")) : v),
    z.number().int().positive().max(9_000_000_000).nullable(),
  ),
});
export type UnitUpdate = z.infer<typeof unitUpdateSchema>;
