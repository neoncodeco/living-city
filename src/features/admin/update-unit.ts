import { eq } from "drizzle-orm";
import { canSetPrice, canSetStatus } from "@/auth/permissions";
import type { Staff } from "@/auth/server";
import type { db as Db } from "@/db";
import { unitHistory, units } from "@/db/schema";
import { unitUpdateSchema } from "@/schemas/property";

export type UpdateResult = { ok: true; changed: string[] } | { ok: false; error: string };

/** Changes one unit and records each changed field with the person who changed it. */
export async function updateUnitAs(db: typeof Db, staff: Staff | null, input: unknown): Promise<UpdateResult> {
  if (!staff) return { ok: false, error: "Sign in to change units." };
  if (!canSetStatus(staff.role)) return { ok: false, error: "Your role cannot change units." };
  const parsed = unitUpdateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Enter the price in whole taka, or leave it empty for “Call for price”." };
  const next = parsed.data;

  return db.transaction(async (tx): Promise<UpdateResult> => {
    const [old] = await tx.select().from(units).where(eq(units.id, next.unitId)).for("update");
    if (!old) return { ok: false, error: "This unit no longer exists." };
    const changes: { field: string; oldValue: string | null; newValue: string | null }[] = [];
    if (old.status !== next.status) changes.push({ field: "status", oldValue: old.status, newValue: next.status });
    if (old.priceBdt !== next.priceBdt) {
      if (!canSetPrice(staff.role)) return { ok: false, error: "Only an owner or editor can change prices." };
      changes.push({ field: "price_bdt", oldValue: old.priceBdt?.toString() ?? null, newValue: next.priceBdt?.toString() ?? null });
    }
    if (!changes.length) return { ok: true, changed: [] };
    await tx.update(units).set({ status: next.status, priceBdt: next.priceBdt }).where(eq(units.id, old.id));
    await tx.insert(unitHistory).values(changes.map((c) => ({ ...c, unitId: old.id, changedBy: staff.id })));
    return { ok: true, changed: changes.map((c) => c.field) };
  });
}
