"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { useApp } from "@/features/layout/app-context";
import { Footer } from "@/features/layout/header";
import { StageLayout } from "@/features/layout/stage-layout";
import { buildingPath, useScene } from "@/features/layout/world-stage";
import { localText } from "@/i18n/messages";
import { formatInt } from "@/lib/format";
import type { ProjectView } from "@/schemas/property";
import { buildingById, buildings, floorName, kindNames, type Building } from "@/three/city/district";
import { useWorld } from "@/three/store";
import { planOf } from "@/three/city/district";
import { BuildingFacts, FloorStack, OpenFloorPanel, Trail } from "./inspector";
import { PlanDrawing } from "./plan-drawing";

const typical = (b: Building) => Math.min(1, b.storeys - 1);
/** In the light version a drawn plan stands where the model would be. */
export function PlanPicture({ b }: { b: Building }) {
  const { t, locale } = useApp(), { floor, flat, room, pickFlat, pickRoom } = useWorld(), f = floor ?? typical(b);
  return <figure className="mx-auto max-w-3xl"><figcaption className="mb-2 font-semibold">{locale === "bn" ? b.nameBn : b.name}, {floorName(f, locale === "bn")}</figcaption><PlanDrawing plan={planOf(b, f)} flat={floor === null ? null : flat} selected={room} turn={b.turn} locale={locale} title={t("planOf", { name: floorName(f, locale === "bn") })} onRoom={floor === null ? undefined : pickRoom} onFlat={floor === null ? undefined : pickFlat} /></figure>;
}

export function BuildingsScreen({ project }: { project: ProjectView | null }) {
  const { Link, t, locale } = useApp(), [query, setQuery] = useState(""), bn = locale === "bn", setHover = useWorld((s) => s.setHover);
  useScene("district", project);
  const q = query.trim().toLowerCase(), found = buildings.filter((b) => !q || [b.name, b.nameBn, ...kindNames[b.kind], b.street, localText("bn", b.street)].some((s) => s.toLowerCase().includes(q)));
  const streets = [...new Set(found.map((b) => b.street))];
  return (
    <StageLayout below={<Footer demo />} picture={<PlanPicture b={buildings[0]} />}>
      <h1>{t("buildingsTitle")}</h1>
      <p className="mt-1">{t("buildingsText")} {t("neighbour")}</p>
      <div className="mt-4"><Label htmlFor="building-search">{t("search")}</Label><Input id="building-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <p role="status" className="mt-4 text-muted-foreground">{found.length ? t("found", { n: formatInt(found.length, locale) }) : t("noBuilding")}</p>
      <div data-testid="building-list">
        {streets.map((s) => (
          <section key={s} className="mt-4"><h2 className="border-b border-ink pb-1 text-lg">{localText(locale, s)}</h2>
            <ul>{found.filter((b) => b.street === s).map((b) => (
              <li key={b.id} className="border-b" onPointerEnter={() => setHover(b.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(b.id)} onBlur={() => setHover(null)}>
                <Link href={buildingPath(b.id)} className="grid min-h-12 grid-cols-[1fr_auto] items-center gap-x-3 px-1 py-1.5 leading-snug hover:bg-accent"><span><span className="block font-semibold">{bn ? b.nameBn : b.name}</span><span className="text-[15px] text-muted-foreground">{b.index ? kindNames[b.kind][bn ? 1 : 0] : t("forSale")}</span></span><span className="text-[15px]">{t("storeys")}: {formatInt(b.storeys, locale)}</span></Link>
              </li>
            ))}</ul></section>
        ))}
      </div>
    </StageLayout>
  );
}

/** A neighbour. It can be explored completely, and it is never offered for sale. */
export function BuildingScreen({ project, id }: { project: ProjectView | null; id: string }) {
  const { Link, t, locale } = useApp(), b = buildingById(id), floor = useWorld((s) => s.floor), flat = useWorld((s) => s.flat), bn = locale === "bn";
  useScene("district", project, { building: id });
  if (!b) return null;
  const plan = floor === null ? null : planOf(b, floor), home = plan?.flats.find((f) => f.id === flat);
  return (
    <StageLayout below={<Footer demo />} picture={<PlanPicture b={b} />}>
      <Trail b={b} extra={<Link href="/buildings" className="flex min-h-11 items-center underline underline-offset-4">{t("allBuildings")}</Link>} />
      <h1>{bn ? b.nameBn : b.name}</h1>
      <p className="mt-0.5 mb-3 font-semibold text-primary" data-testid="neighbour-note">{t("neighbour")}</p>
      {floor === null ? <><BuildingFacts b={b} /><div className="mt-5"><FloorStack b={b} /></div></>
        : <OpenFloorPanel b={b}><h2 className="text-xl">{floorName(floor, bn)}{home ? `, ${t("flat", { code: home.name })}` : ""}</h2></OpenFloorPanel>}
      {floor !== null && <div className="mt-6"><FloorStack b={b} /></div>}
      <p className="mt-6 border-t pt-4"><Button asChild variant="outline"><Link href="/projects/nodirpar">{t("forSale")}: {bn ? "নদীরপাড়" : "Nodirpar"}</Link></Button></p>
    </StageLayout>
  );
}
