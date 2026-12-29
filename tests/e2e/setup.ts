import { hashPassword } from "better-auth/crypto";
import postgres from "postgres";

/** Puts the test database back to its seeded state and adds one sales person. */
export default async function setup() {
  const sql = postgres(process.env.E2E_DATABASE_URL!);
  await sql`delete from leads`;
  await sql`delete from unit_history`;
  await sql`update units set status = 'available', price_bdt = 14000000 where code = '6A'`;
  await sql`delete from "user" where id = 'e2e-sales'`;
  await sql`insert into "user" (id, name, email, role) values ('e2e-sales', 'Sales tester', 'sales@example.test', 'sales')`;
  await sql`insert into account (id, account_id, provider_id, user_id, password) values ('e2e-sales', 'e2e-sales', 'credential', 'e2e-sales', ${await hashPassword(process.env.E2E_PASSWORD!)})`;
  await sql.end();
}
