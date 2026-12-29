import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  // Accounts are created by the owner, never by public sign-up.
  emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
  user: { additionalFields: { role: { type: "string", input: false, defaultValue: "sales" } } },
  session: { expiresIn: 60 * 60 * 12, updateAge: 60 * 60 },
  rateLimit: { enabled: true, window: 60, max: 60, customRules: { "/sign-in/email": { window: 60, max: 5 } } },
  telemetry: { enabled: false },
  plugins: [nextCookies()],
});

export type Role = (typeof schema.userRole.enumValues)[number];
export interface Staff { id: string; name: string; role: Role }

export async function getStaff(): Promise<Staff | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const { id, name, role } = session.user;
  return schema.userRole.enumValues.includes(role as Role) ? { id, name, role: role as Role } : null;
}
export async function requireStaffPage(): Promise<Staff> {
  return (await getStaff()) ?? redirect("/admin/sign-in");
}
