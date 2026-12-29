import { z } from "zod";
import { dhakaToday } from "@/lib/dhaka-time";

export const visitSlots = ["10:00", "12:00", "15:00", "17:00"] as const;

/** Accepts 01XXXXXXXXX, 8801… or +8801… and stores +8801XXXXXXXXX. */
export const bdPhoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^(?:\+?88)?01[3-9]\d{8}$/, "e_phone"))
  .transform((v) => `+88${v.replace(/^\+?88/, "")}`);

const isRealDate = (v: string) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

/** Error texts are message keys, translated where they are shown. */
export const bookingSchema = z.object({
  unitCode: z.string().trim().max(20).optional().default(""),
  name: z.string().trim().min(2, "e_name").max(80),
  phone: bdPhoneSchema,
  visitDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "e_date")
    .refine(isRealDate, "e_realDate")
    .refine((v) => v >= dhakaToday(), "e_past"),
  slot: z.enum(visitSlots),
  message: z.string().trim().max(500).optional().default(""),
  consent: z.literal(true, "e_consent"),
  source: z.string().trim().max(120).optional().default(""),
  /** Honeypot: people never see it, so any value means a bot. */
  website: z.string().max(200).optional().default(""),
});
export type BookingInput = z.input<typeof bookingSchema>;
export type Booking = z.output<typeof bookingSchema>;

export type BookingResult =
  | { ok: true; reference: string }
  | { ok: false; error: string; fields?: Partial<Record<keyof BookingInput, string>> };
