import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, sqlClient } from "./index";
import { demoProject, demoTypes } from "./demo-data";
import { account, floors, projects, units, unitTypes, user } from "./schema";

async function seedProject() {
  const found = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, demoProject.slug));
  if (found.length) return console.log(`Project "${demoProject.slug}" already exists, left unchanged.`);

  await db.transaction(async (tx) => {
    const [p] = await tx.insert(projects).values({
      slug: demoProject.slug, nameEn: demoProject.name, nameBn: demoProject.nameBn, status: demoProject.status,
      address: demoProject.address, storeys: demoProject.storeys, landKatha: demoProject.landKatha,
      handoverDate: demoProject.handoverDate, registrationNo: demoProject.registrationNo,
      approvalNo: demoProject.approvalNo, approvalDate: demoProject.approvalDate,
      facilities: demoProject.facilities, isDemo: true, published: true,
    }).returning({ id: projects.id });

    const types = await tx.insert(unitTypes).values(demoTypes.map((t) => ({ ...t, projectId: p.id }))).returning();
    const numbers = [...new Set(demoProject.units.map((u) => u.floor))];
    const floorRows = await tx.insert(floors).values(
      numbers.map((number) => ({ projectId: p.id, number, objectName: `A_${String(number).padStart(2, "0")}` })),
    ).returning();

    await tx.insert(units).values(demoProject.units.map((u) => ({
      projectId: p.id,
      floorId: floorRows.find((f) => f.number === u.floor)!.id,
      unitTypeId: types.find((t) => t.layout === u.layout)!.id,
      code: u.code, objectName: u.objectName, facing: u.facing, priceBdt: u.priceBdt, status: u.status,
    })));
  });
  console.log(`Added demo project with ${demoProject.units.length} units.`);
}

async function seedAdmin() {
  if (!process.env.ADMIN_EMAIL && !process.env.ADMIN_PASSWORD)
    return console.log("ADMIN_EMAIL and ADMIN_PASSWORD are not set, so no admin was created.");
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = z.object({
    ADMIN_EMAIL: z.email().transform((v) => v.toLowerCase()),
    ADMIN_PASSWORD: z.string().min(12, "ADMIN_PASSWORD needs at least 12 characters"),
  }).parse(process.env);

  const password = await hashPassword(ADMIN_PASSWORD);
  const [existing] = await db.select({ id: user.id }).from(user).where(eq(user.email, ADMIN_EMAIL));
  if (existing) {
    await db.update(account).set({ password, updatedAt: new Date() })
      .where(and(eq(account.userId, existing.id), eq(account.providerId, "credential")));
    return console.log("Admin exists. Password updated from the environment.");
  }
  const id = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(user).values({ id, name: "Site owner", email: ADMIN_EMAIL, emailVerified: true, role: "owner" });
    await tx.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password });
  });
  console.log("Created the owner account.");
}

await seedProject();
await seedAdmin();
await sqlClient.end();
