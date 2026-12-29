"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, getStaff } from "@/auth/server";
import { db } from "@/db";
import { updateUnitAs, type UpdateResult } from "./update-unit";

export async function updateUnit(input: { unitId: string; status: string; priceBdt: string }): Promise<UpdateResult> {
  const result = await updateUnitAs(db, await getStaff(), input);
  if (result.ok && result.changed.length) revalidatePath("/", "layout");
  return result;
}
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/admin/sign-in");
}
