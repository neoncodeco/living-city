import { and, count, eq, gte } from "drizzle-orm";
import type { db as Db } from "@/db";
import { leads, projects, units } from "@/db/schema";
import { bookingSchema, type BookingInput, type BookingResult } from "@/schemas/booking";

const PHONE_LIMIT = 3;

/** Checks and stores one visit request. Kept apart from the action so tests can call it. */
export async function saveLead(db: typeof Db, input: unknown): Promise<BookingResult & { unitCode?: string }> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    const fields: Partial<Record<keyof BookingInput, string>> = {};
    for (const issue of parsed.error.issues) fields[issue.path[0] as keyof BookingInput] ??= issue.message;
    return { ok: false, error: "e_check", fields };
  }
  const b = parsed.data;
  // Bots get an ordinary answer, and nothing is stored.
  if (b.website) return { ok: true, reference: "RECEIVED" };

  const [recent] = await db.select({ n: count() }).from(leads)
    .where(and(eq(leads.phone, b.phone), gte(leads.createdAt, new Date(Date.now() - 3_600_000))));
  if (recent.n >= PHONE_LIMIT) return { ok: false, error: "e_phoneLimit" };

  let unitId: string | null = null;
  if (b.unitCode) {
    const [unit] = await db.select({ id: units.id }).from(units).innerJoin(projects, eq(units.projectId, projects.id))
      .where(and(eq(units.code, b.unitCode), eq(projects.published, true)));
    if (!unit) return { ok: false, error: "e_unit" };
    unitId = unit.id;
  }
  const [row] = await db.insert(leads).values({
    unitId, unitCode: b.unitCode, name: b.name, phone: b.phone, visitAt: new Date(`${b.visitDate}T${b.slot}:00+06:00`),
    message: b.message, source: b.source, consentAt: new Date(),
  }).returning({ id: leads.id });
  return { ok: true, reference: row.id.slice(0, 8).toUpperCase(), unitCode: b.unitCode };
}
