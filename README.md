# Living model: 3D real estate website

Milestone 2 of the site described in "3D real estate website documentation". Visitors look into one invented Dhaka riverside neighbourhood with moving traffic, people, boats, weather and evening lights. All 69 buildings open: any floor slides out as a drawer, and any flat, shop, office, classroom or prayer hall can be seen as a model, as a measured plan or by walking inside, room by room. The Nodirpar tower is the only one for sale, with prices, a loan estimate and visit booking. Staff change prices and status in an admin panel, and the tower's window lights follow.

**Everything shown is demo content.** The company, project, prices, status, shops and every neighbouring building are invented. Registration and approval fields say "Demo: add…" until real details are entered.

## Start it

You need Node.js 22 or newer, pnpm 10 and Docker (or your own PostgreSQL 16 or newer).

```bash
pnpm install
cp .env.example .env          # then fill in the empty values, see below
docker compose up -d          # PostgreSQL on port 5432
pnpm db:migrate               # create the tables
pnpm db:seed                  # add the demo project and your owner account
pnpm dev                      # http://localhost:3000
```

Values to fill in `.env`:

| Name | What to enter |
|---|---|
| `BETTER_AUTH_SECRET` | Output of `openssl rand -base64 32` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Your own login, at least 12 characters. There is no default account |
| `BETTER_AUTH_URL` | The site's public address when it goes live |

The admin panel is at `/admin`. For a live server run `pnpm build`, then `pnpm start`, behind HTTPS.

## Commands

| Command | Does |
|---|---|
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Types, code rules, unit tests |
| `pnpm test:e2e` | Browser tests. Run `pnpm build` first. Needs a second, empty database named in `TEST_DATABASE_URL` (default `living_model_test`), and `CHROME_PATH` or `pnpm exec playwright install chromium` |
| `pnpm db:generate` | New migration after editing `src/db/schema.ts` |
| `pnpm preview:build` | One HTML file in `preview-dist/` with sample data and no server |

## Where things are

```text
src/app/             pages, admin and API routes
src/features/        screens, unit explorer, booking, admin
src/components/ui/   interface components in shadcn/ui style
src/three/plan/      floor plans as numbers: rooms, doors, windows, furniture
src/three/city/      streets, plots and the 69 buildings
src/three/sim/       routes of traffic, people and boats
src/three/build/     turns plans and buildings into shapes
src/three/scenes/    land, moving life, opened floors, comparison table
src/three/world/     canvas, materials, sky, rain, labels, picking
src/three/camera/    camera positions and movement
src/three/store.ts   what is open, time, weather, motion, comparison
src/db/              tables, migrations, queries, seed
src/schemas/         Zod rules shared by forms and server
src/i18n/            English and Bangla text
```

- **Plans come first:** `src/three/plan` holds measurements in metres. The 3D rooms, drawn plans, labels, room sizes and descriptions all read the same numbers, so they cannot disagree. Unit tests check every floor of every building: each room has a door, furniture stays inside and clear of doors, and areas add up.
- **Status to light:** a unit's `status` sets the light in its windows through a small data texture (`world/city-state.ts`). The same record fills the lists.
- **Names:** `A_07_7B` is building, floor and unit, in the database.
- **Your own building:** enter its rooms in `plan/nodirpar.ts` and its size and storeys as the first entry in `city/district.ts`. A modelled GLB would replace the tower part of `build/exterior.ts`. File addresses belong in the `models_3d` table.
- **Motion:** every position is a pure function of time, so the scene is the same on each visit and tests can replay it. "Pause motion" stops it. It starts paused for visitors who ask their device for less motion, and rests when the tab is hidden or the model is scrolled away.
- **Debugging:** open a page with `#debug` for `livingModel.getState()` and `livingModelCost()` in the browser console.
- **Business details:** phone, WhatsApp and address are in `src/lib/company.ts`. Buttons stay hidden while they are empty.

## What one frame costs

Measured at the first view with `livingModelCost()`. These are counts, not speeds: nothing has been timed on real phones or graphics cards.

| Level | Draw calls | Triangles | With shadows redrawn |
|---|---|---|---|
| Desktop (`high`) | 30 | 363,000 | 36 calls, 542,000 triangles |
| Phone (`medium`) | 30 | 197,000 | 36 calls, about 303,000 triangles |

Phones also get half the vehicles, a third of the walkers, fewer trees and leaves, a smaller ground picture, smaller shadows and about 30 drawings a second at most. Shadows are redrawn only when the sun, the camera's target or an open floor moves. Moving vehicles and people carry a soft painted shade instead of a true shadow.

## Not connected yet

- Email or WhatsApp alerts for new requests. `src/features/leads/notify.ts` is the place. Requests are saved and listed at `/admin/leads`.
- File storage and uploads, spam service, error reports, visitor statistics and AI search.
- Two-step login, password reset and screens to add projects or staff.
- About, Area guide, Landowners and Journal pages. Privacy and Terms are needed before collecting real requests.
- The booking limit is kept in one server's memory. Use a shared store before running several servers.

## Before going live

1. Replace the demo project, neighbours and company, and remove `robots` in `src/app/layout.tsx`.
2. Enter real registration and approval details. The database refuses to publish a project without them, but it cannot tell whether they are true.
3. Have a person check the Bangla text, and a lawyer check the legal details.
4. Test speed on real phones. Model size limits have not been measured on phone hardware.
