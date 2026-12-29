"use client";

import { Button } from "@/components/ui/button";
import { FloorStack, OpenFloorPanel, Trail } from "@/features/buildings/inspector";
import { useApp } from "@/features/layout/app-context";
import { formatBdt, formatInt, pricePerSqft } from "@/lib/format";
import { matchesFilters, noFilters } from "@/schemas/filters";
import type { ProjectView, UnitView } from "@/schemas/property";
import { buildings, floorName } from "@/three/city/district";
import { useWorld } from "@/three/store";
import { UnitFiltersPanel } from "./filters";
import { SaveButton, StatusBadge, UnitSummary } from "./unit-bits";

const tower = buildings[0];
/** The list does everything the 3D tower does, for keyboards, screen readers and phones without 3D. */
export function Explorer({ project }: { project: ProjectView }) {
  const { t, locale } = useApp(), { floor, flat, filters, setFilters, show } = useWorld();
  const unit = project.units.find((u) => u.floor === floor && u.code.slice(-1) === flat) ?? null;
  const rank = { available: 0, booked: 1, sold: 2 }, pool = project.units.filter((u) => floor === null || u.floor === floor);
  const shown = pool.filter((u) => matchesFilters(u, filters)).sort((a, b) => rank[a.status] - rank[b.status] || b.floor - a.floor || a.code.localeCompare(b.code));
  const choose = (u: UnitView) => show("district", { building: tower.id, floor: u.floor, flat: u.code.slice(-1) });
  return (
    <div>
      <Trail b={tower} />
      {floor !== null && (
        <div className="mb-6 border-b border-ink pb-6">
          <OpenFloorPanel b={tower} units={project.units}>
            {unit ? <UnitHead project={project} unit={unit} /> : <h2 className="text-xl">{floorName(floor, locale === "bn")}</h2>}
          </OpenFloorPanel>
        </div>
      )}
      <FloorStack b={tower} units={project.units} />
      <h2 className="mt-7 mb-3">{t("schedule")}</h2>
      <UnitFiltersPanel />
      <p role="status" className="mt-4 mb-2 font-semibold">{t("matching", { n: formatInt(shown.length, locale), total: formatInt(pool.length, locale) })}</p>
      {shown.length === 0 ? <div className="border-y py-4"><p>{t("none")}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => setFilters(noFilters)}>{t("clear")}</Button></div> : (
        <ul className="border-t border-ink" data-testid="unit-list">
          {shown.map((u) => (
            <li key={u.id} className="border-b"><button type="button" aria-pressed={unit?.code === u.code} onClick={() => choose(u)} data-unit={u.code} data-status={u.status} className="grid w-full cursor-pointer grid-cols-[2.8rem_minmax(0,1fr)_auto] items-center gap-x-2 px-1 py-2 text-left leading-snug hover:bg-accent aria-pressed:bg-ink aria-pressed:text-white">
              <span className="text-lg font-bold">{u.code}</span><span><span className="block font-semibold">{formatBdt(u.priceBdt, locale)}</span><span className="text-[15px]"><UnitSummary unit={u} /></span></span><StatusBadge status={u.status} />
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
function UnitHead({ project, unit }: { project: ProjectView; unit: UnitView }) {
  const { Link, t, locale } = useApp(), per = pricePerSqft(unit.priceBdt, unit.sizeSqft);
  return (
    <div data-testid="unit-detail">
      <div className="flex items-center justify-between gap-3"><h2 className="text-2xl">{t("flat", { code: unit.code })}</h2><StatusBadge status={unit.status} /></div>
      <p className="text-xl font-semibold">{formatBdt(unit.priceBdt, locale)}{per && <span className="ml-2 text-base font-normal text-muted-foreground">{t("perSqft", { price: `৳${formatInt(per, locale)}` })}</span>}</p>
      <div className="my-3 grid grid-cols-2 gap-2"><Button asChild><Link href={`/projects/${project.slug}/${unit.code}`}>{t("openThis")}</Link></Button><SaveButton code={unit.code} className="px-2 whitespace-normal leading-tight" /></div>
    </div>
  );
}
