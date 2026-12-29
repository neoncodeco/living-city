import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { cache } from "react";
import { projectViewSchema, type ProjectView } from "@/schemas/property";
import { db } from "./index";
import { floors, leads, projects, unitHistory, units, unitTypes, user } from "./schema";

async function loadUnits(projectId: string) {
  return db
    .select({
      id: units.id, code: units.code, objectName: units.objectName, floor: floors.number, facing: units.facing,
      status: units.status, priceBdt: units.priceBdt, typeName: unitTypes.name, layout: unitTypes.layout,
      sizeSqft: unitTypes.sizeSqft, beds: unitTypes.beds, baths: unitTypes.baths, balconies: unitTypes.balconies,
    })
    .from(units)
    .innerJoin(floors, eq(units.floorId, floors.id))
    .innerJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
    .where(eq(units.projectId, projectId))
    .orderBy(asc(floors.number), asc(units.code));
}

export const getPublishedProjects = cache(async (): Promise<ProjectView[]> => {
  const rows = await db.select().from(projects).where(eq(projects.published, true)).orderBy(asc(projects.createdAt));
  return Promise.all(
    rows.map(async (p) => projectViewSchema.parse({ ...p, name: p.nameEn, units: await loadUnits(p.id) })),
  );
});

export async function getProject(slug: string) {
  return (await getPublishedProjects()).find((p) => p.slug === slug) ?? null;
}

export async function getAdminUnits() {
  const rows = await db.select({ id: projects.id, name: projects.nameEn }).from(projects).orderBy(asc(projects.createdAt));
  return Promise.all(rows.map(async (p) => ({ ...p, units: await loadUnits(p.id) })));
}

export async function getLeads() {
  return db.select().from(leads).orderBy(desc(leads.createdAt)).limit(200);
}

export async function getRecentHistory() {
  return db
    .select({
      id: unitHistory.id, code: units.code, field: unitHistory.field, oldValue: unitHistory.oldValue,
      newValue: unitHistory.newValue, changedAt: unitHistory.changedAt, by: user.name,
    })
    .from(unitHistory)
    .innerJoin(units, eq(unitHistory.unitId, units.id))
    .leftJoin(user, eq(unitHistory.changedBy, user.id))
    .orderBy(desc(unitHistory.changedAt))
    .limit(20);
}
