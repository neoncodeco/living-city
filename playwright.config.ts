import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

// The tests write to this database, so it is always separate from DATABASE_URL.
const url = process.env.TEST_DATABASE_URL ?? "postgres://living:living_dev@localhost:5432/living_model_test";
if (!/test/.test(new URL(url).pathname)) throw new Error("TEST_DATABASE_URL must name a database with “test” in it.");
// Fresh logins for each run, shared with the worker processes through the environment.
process.env.E2E_PASSWORD ??= randomBytes(12).toString("hex");
process.env.E2E_DATABASE_URL = url;
const env = {
  DATABASE_URL: url, BETTER_AUTH_URL: "http://localhost:3100", BETTER_AUTH_SECRET: process.env.E2E_SECRET ??= randomBytes(32).toString("hex"),
  ADMIN_EMAIL: "owner@example.test", ADMIN_PASSWORD: process.env.E2E_PASSWORD, NEXT_TELEMETRY_DISABLED: "1",
};

export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 30_000 },
  globalSetup: "./tests/e2e/setup.ts",
  use: {
    baseURL: "http://localhost:3100",
    viewport: { width: 1440, height: 900 },
    launchOptions: {
      executablePath: process.env.CHROME_PATH,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
    },
  },
  webServer: { command: "pnpm db:migrate && pnpm db:seed && pnpm next start -p 3100", url: "http://localhost:3100/admin/sign-in", env, timeout: 90_000, reuseExistingServer: false },
});
