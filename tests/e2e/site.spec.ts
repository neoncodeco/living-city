import { expect, test, type Page, type Request } from "@playwright/test";
import postgres from "postgres";

const sql = postgres(process.env.E2E_DATABASE_URL!);
test.afterAll(() => sql.end());

async function signIn(page: Page, email: string) {
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(process.env.E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Nodirpar" })).toBeVisible();
}
const unit6A = async () => (await sql`select id, status, price_bdt::text as price from units where code = '6A'`)[0];

/** Two pictures of the same patch of the model, a moment apart. Returns the share of pixels that changed. */
async function changed(page: Page, wait = 1600) {
  const clip = { x: 40, y: 80, width: 700, height: 420 }, first = await page.screenshot({ clip });
  await page.waitForTimeout(wait);
  const second = await page.screenshot({ clip });
  return page.evaluate(async ([a, b]) => {
    const read = async (d: string) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d")!; g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
    const p = await read(a), q = await read(b); let n = 0;
    for (let k = 0; k < p.length; k += 4) if (Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]) > 24) n++;
    return n / (p.length / 4);
  }, [first.toString("base64"), second.toString("base64")]);
}

test("a floor opens from the 3D tower and from the list", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projects/nodirpar");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(4000);

  // Click the tower itself. Tags such as "7A available" are drawn only once the drawer's rooms exist.
  await page.mouse.click(480, 420);
  const open = page.locator("[data-floor][aria-pressed=true]");
  await expect(open).toHaveCount(1);
  const floor = await open.getAttribute("data-floor");
  await expect(page.locator(".tag-words", { hasText: new RegExp(`^${floor}A `) })).toBeVisible();

  await page.getByRole("button", { name: "All floors" }).click();
  await page.locator("[data-floor='7']").click();
  await expect(page.locator(".tag-words", { hasText: /^7A / })).toBeVisible();
  await page.locator("[data-flat='7A']").click();
  await expect(page.getByTestId("unit-detail")).toContainText("Flat 7A");

  // The same canvas stays in place when the page changes.
  await page.evaluate(() => { document.querySelector("canvas")!.dataset.mark = "first"; });
  await page.getByRole("link", { name: "Open flat page" }).click();
  await expect(page).toHaveURL(/\/projects\/nodirpar\/7A$/);
  await expect(page.locator(".tag[data-kind=room] .tag-words", { hasText: "Kitchen" })).toBeVisible();
  await expect(page.locator("canvas")).toHaveAttribute("data-mark", "first");

  // Walk through the rooms
  await page.locator("[data-testid=room-list] button", { hasText: "Living" }).click();
  await expect(page.getByTestId("room-detail")).toContainText("398 sqft");
  await expect(page.getByRole("button", { name: "Walk inside" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next room" }).click();
  await expect(page.getByTestId("room-detail")).not.toContainText("398 sqft");
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(page.locator(".tag[data-kind=measure] .tag-words").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("the city moves, and Pause motion stops it", async ({ page }) => {
  await page.goto("/buildings");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(9000);
  expect(await changed(page)).toBeGreaterThan(0.001);
  await page.getByRole("button", { name: "Pause motion" }).click();
  await page.waitForTimeout(2500);
  expect(await changed(page)).toBe(0);
  await page.getByRole("button", { name: "Play motion" }).click();
  await page.waitForTimeout(500);
  expect(await changed(page)).toBeGreaterThan(0.001);
});

test("motion waits when the visitor has asked for less of it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/buildings");
  await expect(page.getByRole("button", { name: "Play motion" })).toBeVisible();
  await page.waitForTimeout(5000);
  expect(await changed(page)).toBe(0);
});

test("every building opens, floor by floor, and only Nodirpar is for sale", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/buildings");
  await page.getByRole("button", { name: "Light version" }).click();
  const links = page.locator("[data-testid=building-list] a"), paths = await links.evaluateAll((l) => l.map((a) => a.getAttribute("href")!));
  expect(new Set(paths).size).toBe(paths.length);
  expect(paths.length).toBeGreaterThan(60);
  for (const path of paths) {
    await page.goto(path);
    const floors = page.locator("[data-floor]"), n = await floors.count();
    expect(n, path).toBeGreaterThan(0);
    for (let f = 0; f < n; f++) {
      await page.locator(`[data-floor='${f}']`).click();
      await expect(page.getByTestId("open-floor").locator("svg[data-plan]"), `${path} floor ${f}`).toBeVisible();
      const flat = page.locator("[data-flat]").first();
      if (await flat.count()) await flat.click();
      await expect(page.locator("[data-room]"), `${path} floor ${f}`).not.toHaveCount(0);
    }
    if (path.startsWith("/buildings/")) {
      await expect(page.getByTestId("neighbour-note")).toHaveText("Invented demo building. Not for sale.");
      expect(await page.locator("main").innerText()).not.toContain("৳");
      await expect(page.locator("form")).toHaveCount(0);
    }
  }
});

test("rooms are built on demand and thrown away again", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/buildings#debug");
  await expect(page.locator("canvas")).toBeVisible();
  await page.waitForTimeout(3000);
  const counts = await page.evaluate(async () => {
    type State = { show(v: string, at?: object): void; pickFloor(f: number): void };
    const w = window as unknown as { livingModel: { getState(): State }; livingModelCost(): { geometries: number } };
    const rest = () => new Promise((r) => setTimeout(r, 260)), s = w.livingModel.getState(), ids = [...document.querySelectorAll("[data-testid=building-list] a")].map((a) => a.getAttribute("href")!.split("/").pop()!);
    s.show("district", { building: ids[0], floor: 0 }); await rest(); await rest(); s.show("district"); await rest(); await rest();
    const before = w.livingModelCost().geometries; let most = 0;
    for (const id of ids) { s.show("district", { building: id, floor: 0 }); await rest(); most = Math.max(most, w.livingModelCost().geometries); }
    s.show("district"); await rest(); await rest();
    return { before, most, after: w.livingModelCost().geometries };
  });
  expect(counts.most).toBeGreaterThan(counts.before);
  expect(counts.after).toBeLessThanOrEqual(counts.before);
  expect(errors).toEqual([]);
});

test("filters change the list", async ({ page }) => {
  await page.goto("/projects/nodirpar");
  await page.getByRole("switch", { name: "Available only" }).click();
  await page.getByLabel("Bedrooms").selectOption("3");
  await expect(page.locator("[data-unit]").first()).toBeVisible();
  const status = await page.locator("[data-unit]").evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.status));
  expect(new Set(status)).toEqual(new Set(["available"]));
  await page.getByLabel("Budget").selectOption("12000000");
  await expect(page.getByText("No flat matches these filters.")).toBeVisible();
});

test("form errors follow the language", async ({ page }) => {
  await page.goto("/contact");
  await page.getByRole("button", { name: "বাংলা" }).click();
  await page.getByRole("button", { name: "ভিজিটের অনুরোধ পাঠান" }).click();
  await expect(page.getByText("আপনার নাম লিখুন")).toBeVisible();
  await expect(page.getByText("একটি তারিখ বাছুন")).toBeVisible();
  await expect(page.getByText("ফোন করার জন্য সম্মতি দিন")).toBeVisible();
});

test("a booking is checked, then saved with its flat", async ({ page }) => {
  await page.goto("/projects/nodirpar/8B");
  await page.getByRole("button", { name: "Request this visit" }).click();
  await expect(page.getByText("Enter your name")).toBeVisible();
  expect(await sql`select 1 from leads`).toHaveLength(0);

  await page.getByLabel("Your name").fill("E2E Visitor");
  await page.getByLabel("Mobile number").fill("01712 345678");
  await page.getByLabel("Preferred date").fill("2030-05-20");
  await page.getByLabel("Preferred time").selectOption("15:00");
  await page.getByLabel("You may call me about this visit.").check();
  await page.getByRole("button", { name: "Request this visit" }).click();
  await expect(page.getByText("Your visit request is saved")).toBeVisible();

  const [lead] = await sql`select l.*, u.code from leads l join units u on u.id = l.unit_id`;
  expect(lead).toMatchObject({ name: "E2E Visitor", phone: "+8801712345678", unit_code: "8B", code: "8B", source: "/projects/nodirpar/8B" });
  expect(lead.visit_at.toISOString()).toBe("2030-05-20T09:00:00.000Z");
});

test("a filled honeypot is not stored", async ({ page }) => {
  const [before] = await sql`select count(*)::int as n from leads`;
  await page.goto("/contact");
  await page.getByLabel("Your name").fill("Bot");
  await page.getByLabel("Mobile number").fill("01812345678");
  await page.getByLabel("Preferred date").fill("2030-05-20");
  await page.getByLabel("You may call me about this visit.").check();
  await page.locator("input[name=website]").evaluate((el: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, "http://spam.example");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.getByRole("button", { name: "Request this visit" }).click();
  await expect(page.getByText("Your visit request is saved")).toBeVisible();
  const [after] = await sql`select count(*)::int as n from leads`;
  expect(after.n).toBe(before.n);
});

test("only signed-in staff change units, and the public page follows", async ({ page, browser }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/sign-in/);
  const signUp = await page.request.post("/api/auth/sign-up/email", { data: { name: "x", email: "x@example.test", password: "long-enough-pass" }, headers: { origin: "http://localhost:3100" } });
  expect(signUp.ok()).toBe(false);

  await signIn(page, "owner@example.test");
  let action: Request | undefined;
  page.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) action = r; });
  const row = page.getByTestId("row-6A");
  await row.getByLabel("Status of 6A").selectOption("sold");
  await row.getByLabel("Price of 6A in taka").fill("14500000");
  await row.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await unit6A()).status).toBe("sold");
  expect((await unit6A()).price).toBe("14500000");
  const history = await sql`select h.field, h.old_value, h.new_value, u.role from unit_history h join "user" u on u.id = h.changed_by order by h.field`;
  expect(history.map((h) => ({ ...h }))).toEqual([
    { field: "price_bdt", old_value: "14000000", new_value: "14500000", role: "owner" },
    { field: "status", old_value: "available", new_value: "sold", role: "owner" },
  ]);

  // The 3D windows and this list read the same record.
  const visitor = await browser.newPage();
  await visitor.goto("/projects/nodirpar");
  await expect(visitor.locator("[data-unit='6A']")).toHaveAttribute("data-status", "sold");
  await expect(visitor.locator("[data-unit='6A']")).toContainText("৳1.45 crore");

  // Replay the same server call without a session, then as sales staff changing a price.
  const { id } = await unit6A();
  const send = (p: Page, priceBdt: string) => p.request.post("/admin", {
    headers: { "next-action": action!.headers()["next-action"], "content-type": "text/plain;charset=UTF-8", accept: "text/x-component", origin: "http://localhost:3100" },
    data: JSON.stringify([{ unitId: id, status: "available", priceBdt }]),
  });
  expect(await (await send(visitor, "1")).text()).toContain("Sign in to change units.");
  await visitor.close();

  const context = await browser.newContext();
  const sales = await context.newPage();
  await signIn(sales, "sales@example.test");
  await expect(sales.getByLabel("Price of 6A in taka")).toBeDisabled();
  expect(await (await send(sales, "1")).text()).toContain("Only an owner or editor can change prices.");
  expect(await unit6A()).toMatchObject({ status: "sold", price: "14500000" });
  expect(await (await send(sales, "14500000")).text()).toContain('"ok":true');
  expect((await unit6A()).status).toBe("available");
  await context.close();
});

test("the light version, comparison and Bangla work without the model", async ({ page }) => {
  await page.goto("/projects/nodirpar");
  await page.getByRole("button", { name: "Light version" }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.locator("[data-floor='8']").click();
  await page.locator("[data-unit='8B']").click();
  await expect(page.locator("svg[data-plan]").first()).toBeVisible();
  await page.getByRole("button", { name: "Add to compare" }).click();
  await page.getByRole("link", { name: "Compare (1)" }).click();
  await expect(page.getByRole("link", { name: "8B" })).toBeVisible();
  await page.getByRole("button", { name: "বাংলা" }).click();
  await expect(page.getByRole("heading", { name: "ফ্ল্যাট তুলনা" })).toBeVisible();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "8B" })).toBeVisible();
});

test("pages carry their text without scripts, and unknown pages answer 404", async ({ request }) => {
  const html = await (await request.get("/projects/nodirpar/8B")).text();
  expect(html).toContain("Flat 8B, Nodirpar");
  expect(html).toContain("1.31 crore");
  expect((await request.get("/projects/nodirpar/99Z")).status()).toBe(404);
  expect((await request.get("/nothing-here")).status()).toBe(404);
});
