import { sql } from "drizzle-orm";
import {
  bigint, boolean, check, date, doublePrecision, index, integer, jsonb, pgEnum, pgTable, smallint, text, timestamp,
  uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

export const unitStatus = pgEnum("unit_status", ["available", "booked", "sold"]);
export const projectStatus = pgEnum("project_status", ["upcoming", "ongoing", "ready"]);
export const facing = pgEnum("facing", ["south-west", "south-east", "north-west", "north-east"]);
export const ownerType = pgEnum("owner_type", ["project", "unit_type", "unit"]);
export const deviceLevel = pgEnum("device_level", ["high", "medium", "light"]);
export const mediaKind = pgEnum("media_kind", ["photo", "progress", "floor_plan", "brochure", "view"]);
export const leadStatus = pgEnum("lead_status", ["new", "contacted", "visited", "closed"]);
export const userRole = pgEnum("user_role", ["owner", "editor", "sales"]);
export const locale = pgEnum("locale", ["en", "bn"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const at = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => at("created_at").notNull().defaultNow();

/* Better Auth tables */
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  role: userRole("role").notNull().default("sales"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
});
export const session = pgTable("session", {
  id: text("id").primaryKey(),
  token: text("token").notNull().unique(),
  expiresAt: at("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("session_user_idx").on(t.userId)]);
export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: at("access_token_expires_at"),
  refreshTokenExpiresAt: at("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("account_user_idx").on(t.userId)]);
export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: at("expires_at").notNull(),
  createdAt: createdAt(),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [index("verification_identifier_idx").on(t.identifier)]);

/* Property tables */
export const projects = pgTable("projects", {
  id: id(),
  slug: text("slug").notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameBn: text("name_bn").notNull(),
  status: projectStatus("status").notNull(),
  address: text("address").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  storeys: smallint("storeys").notNull(),
  landKatha: doublePrecision("land_katha"),
  handoverDate: date("handover_date").notNull(),
  registrationNo: text("registration_no").notNull().default(""),
  approvalNo: text("approval_no").notNull().default(""),
  approvalDate: text("approval_date").notNull().default(""),
  facilities: jsonb("facilities").$type<string[]>().notNull().default([]),
  isDemo: boolean("is_demo").notNull().default(false),
  published: boolean("published").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [
  check("projects_publish_needs_approval",
    sql`not ${t.published} or (${t.registrationNo} <> '' and ${t.approvalNo} <> '' and ${t.approvalDate} <> '')`),
]);

export const floors = pgTable("floors", {
  id: id(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  number: smallint("number").notNull(),
  objectName: text("object_name").notNull(),
}, (t) => [
  uniqueIndex("floors_project_number").on(t.projectId, t.number),
  uniqueIndex("floors_project_object").on(t.projectId, t.objectName),
]);

export const unitTypes = pgTable("unit_types", {
  id: id(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** Which procedural interior to draw until a GLB exists. */
  layout: text("layout", { enum: ["A", "B"] }).notNull(),
  sizeSqft: integer("size_sqft").notNull(),
  beds: smallint("beds").notNull(),
  baths: smallint("baths").notNull(),
  balconies: smallint("balconies").notNull(),
});

export const units = pgTable("units", {
  id: id(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  floorId: uuid("floor_id").notNull().references(() => floors.id, { onDelete: "cascade" }),
  unitTypeId: uuid("unit_type_id").notNull().references(() => unitTypes.id),
  code: text("code").notNull(),
  objectName: text("object_name").notNull(),
  facing: facing("facing").notNull(),
  /** Whole taka. Null means "Call for price". */
  priceBdt: bigint("price_bdt", { mode: "number" }),
  status: unitStatus("status").notNull().default("available"),
}, (t) => [
  uniqueIndex("units_project_code").on(t.projectId, t.code),
  uniqueIndex("units_project_object").on(t.projectId, t.objectName),
  index("units_floor_idx").on(t.floorId),
  check("units_price_positive", sql`${t.priceBdt} is null or ${t.priceBdt} > 0`),
]);

export const models3d = pgTable("models_3d", {
  id: id(),
  ownerType: ownerType("owner_type").notNull(),
  ownerId: uuid("owner_id").notNull(),
  level: deviceLevel("level").notNull(),
  fileUrl: text("file_url").notNull(),
  posterUrl: text("poster_url"),
  sizeBytes: integer("size_bytes").notNull(),
  version: integer("version").notNull().default(1),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("models_owner_level_version").on(t.ownerType, t.ownerId, t.level, t.version)]);

export const media = pgTable("media", {
  id: id(),
  ownerType: ownerType("owner_type").notNull(),
  ownerId: uuid("owner_id").notNull(),
  kind: mediaKind("kind").notNull(),
  url: text("url").notNull(),
  altEn: text("alt_en").notNull(),
  altBn: text("alt_bn").notNull(),
  takenAt: date("taken_at"),
}, (t) => [index("media_owner_idx").on(t.ownerType, t.ownerId)]);

export const leads = pgTable("leads", {
  id: id(),
  /** Null when the visitor asked about the project, not one flat. */
  unitId: uuid("unit_id").references(() => units.id, { onDelete: "set null" }),
  unitCode: text("unit_code").notNull().default(""),
  name: text("name").notNull(),
  phone: text("phone").notNull(),
  visitAt: at("visit_at").notNull(),
  message: text("message").notNull().default(""),
  source: text("source").notNull().default(""),
  status: leadStatus("status").notNull().default("new"),
  assignedTo: text("assigned_to").references(() => user.id, { onDelete: "set null" }),
  consentAt: at("consent_at").notNull(),
  createdAt: createdAt(),
}, (t) => [index("leads_created_idx").on(t.createdAt), index("leads_phone_idx").on(t.phone, t.createdAt)]);

export const unitHistory = pgTable("unit_history", {
  id: id(),
  unitId: uuid("unit_id").notNull().references(() => units.id, { onDelete: "cascade" }),
  changedBy: text("changed_by").references(() => user.id, { onDelete: "set null" }),
  field: text("field").notNull(),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  changedAt: at("changed_at").notNull().defaultNow(),
}, (t) => [index("unit_history_unit_idx").on(t.unitId, t.changedAt)]);

export const posts = pgTable("posts", {
  id: id(),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  slug: text("slug").notNull(),
  locale: locale("locale").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  publishedAt: at("published_at"),
}, (t) => [uniqueIndex("posts_slug_locale").on(t.slug, t.locale)]);
