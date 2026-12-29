"use server";

import { headers } from "next/headers";
import { db } from "@/db";
import { createRateLimiter } from "@/lib/rate-limit";
import type { BookingInput, BookingResult } from "@/schemas/booking";
import { notifySales } from "./notify";
import { saveLead } from "./save-lead";

const allow = createRateLimiter(8, 10 * 60_000);

export async function bookVisit(input: BookingInput): Promise<BookingResult> {
  // Behind a proxy, make sure it sets this header itself and drops any value sent by the visitor.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!allow(ip)) return { ok: false, error: "e_busy" };
  const result = await saveLead(db, input);
  if (!result.ok) return result;
  if (result.unitCode !== undefined) await notifySales({ reference: result.reference, unitCode: result.unitCode });
  return { ok: true, reference: result.reference };
}
