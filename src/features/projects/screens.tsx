"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableCell, TableHead } from "@/components/ui/table";
import { BuildingFacts, OpenFloorPanel } from "@/features/buildings/inspector";
import { PlanDrawing } from "@/features/buildings/plan-drawing";
import { PlanPicture } from "@/features/buildings/screens";
import { useApp } from "@/features/layout/app-context";
import { Footer } from "@/features/layout/header";
import { Band, ModelWindow, StageLayout } from "@/features/layout/stage-layout";
import { useScene } from "@/features/layout/world-stage";
import { BookingForm } from "@/features/leads/booking-form";
import { Explorer } from "@/features/units/explorer";
import { LoanCalculator } from "@/features/units/loan-calculator";
import { SaveButton, StatusBadge, UnitSummary } from "@/features/units/unit-bits";
import { localText, type Locale } from "@/i18n/messages";
import { company } from "@/lib/company";
import { formatBdt, formatInt, pricePerSqft } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectView, UnitView } from "@/schemas/property";
import { buildings, floorName, planOf } from "@/three/city/district";
import { findUnit, useWorld } from "@/three/store";

const tower = buildings[0];
export const monthYear = (iso: string, locale: Locale) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

export function ProjectFacts({ project }: { project: ProjectView }) {
  const { t, locale } = useApp();
  const facts = [[t("address"), localText(locale, project.address)], [t("status"), t(project.status)], [t("handover"), monthYear(project.handoverDate, locale)], [t("floorsWithFlats"), formatInt(project.storeys, locale)], ...(project.landKatha ? [[t("land"), t("katha", { n: formatInt(project.landKatha, locale) })]] : []), [t("facilities"), project.facilities.map((f) => localText(locale, f)).join(", ")], [t("registration"), localText(locale, project.registrationNo)], [t("approval"), localText(locale, project.approvalNo)], [t("approvalDate"), localText(locale, project.approvalDate)]];
  return <div><h2 className="mb-3">{t("facts")}</h2><dl className="border-t border-ink">{facts.map(([k, v]) => <div key={k} className="grid gap-x-6 border-b py-2 sm:grid-cols-[12rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl></div>;
}

export function ProjectScreen({ project }: { project: ProjectView }) {
  const { locale } = useApp();
  useScene("district", project, { building: tower.id });
  const open = useWorld((s) => s.floor !== null);
  return (
    <StageLayout picture={<PlanPicture b={tower} />} below={<>
      <Band><div className="grid gap-x-16 gap-y-10 lg:grid-cols-2"><ProjectFacts project={project} /><BookingForm /></div></Band>
      <Footer demo={project.isDemo} />
    </>}>
      <h1>{locale === "bn" ? project.nameBn : project.name}</h1>
      <p className="mt-0.5 mb-4">{localText(locale, project.address)}</p>
      {!open && <div className="mb-5"><BuildingFacts b={tower} /></div>}
      <Explorer project={project} />
    </StageLayout>
  );
}

export function UnitScreen({ project, code }: { project: ProjectView; code: string }) {
  const { t } = useApp(), unit = findUnit(project, code);
  useScene("district", project, { building: tower.id, floor: unit?.floor ?? null, flat: code.slice(-1) });
  useEffect(() => { if (location.hash === "#book") document.getElementById("book")?.scrollIntoView(); }, []);
  if (!unit) return null;
  return <UnitSheet project={project} unit={unit} back={t("back")} />;
}
function UnitSheet({ project, unit, back }: { project: ProjectView; unit: UnitView; back: string }) {
  const { Link, t, locale } = useApp(), per = pricePerSqft(unit.priceBdt, unit.sizeSqft), level = useWorld((s) => s.level), room = useWorld((s) => s.room), pickRoom = useWorld((s) => s.pickRoom), floor = useWorld((s) => s.floor);
  // The page keeps to its own flat, whatever is picked on the open floor.
  const flat = useWorld((s) => s.flat), show = useWorld((s) => s.show);
  useEffect(() => { if (floor === unit.floor && flat === null) show("district", { building: tower.id, floor: unit.floor, flat: unit.code.slice(-1) }); }, [floor, flat, unit, show]);
  return (
    <StageLayout picture={level === "light" ? <PlanDrawing plan={planOf(tower, unit.floor)} flat={unit.code.slice(-1)} selected={room} turn={0} locale={locale} title={t("planOf", { name: t("flat", { code: unit.code }) })} onRoom={pickRoom} className="mx-auto max-w-3xl" /> : null} below={<>
      <Band><div className="grid gap-x-16 gap-y-10 lg:grid-cols-2"><LoanCalculator priceBdt={unit.priceBdt} /><BookingForm unitCode={unit.code} /></div></Band>
      <Footer demo={project.isDemo} />
    </>}>
      <Link href={`/projects/${project.slug}`} className="-mt-2 inline-flex h-11 items-center underline underline-offset-4">{back}</Link>
      <div className="flex items-center justify-between gap-3"><h1>{t("flat", { code: unit.code })}</h1><StatusBadge status={unit.status} /></div>
      <p className="mt-1 text-2xl font-semibold">{formatBdt(unit.priceBdt, locale)}</p>
      {per && <p className="text-muted-foreground">{t("perSqft", { price: `৳${formatInt(per, locale)}` })}</p>}
      <p className="mt-1"><UnitSummary unit={unit} />, {floorName(unit.floor, locale === "bn")}</p>
      {unit.status !== "available" && <p className="mt-2 border-l-2 border-primary pl-3">{t("notForSale", { status: t(unit.status).toLowerCase() })}</p>}
      <div className="my-4 grid grid-cols-2 gap-2"><Button asChild><a href="#book">{t("bookVisit")}</a></Button><SaveButton code={unit.code} className="px-2 leading-tight whitespace-normal" /></div>
      <OpenFloorPanel b={tower} units={project.units.filter((u) => u.code === unit.code)} only />
    </StageLayout>
  );
}

export function CompareScreen({ project }: { project: ProjectView }) {
  const { Link, t, locale } = useApp(), { shortlist, toggleShortlist, level } = useWorld();
  useScene("compare", project);
  const units = shortlist.map((c) => findUnit(project, c)).filter((u) => u !== null);
  const rows: [string, (u: UnitView) => React.ReactNode][] = [
    [t("status"), (u) => <StatusBadge status={u.status} />], [t("price"), (u) => formatBdt(u.priceBdt, locale)], [t("size"), (u) => `${formatInt(u.sizeSqft, locale)} ${t("sqft")}`],
    [t("bedrooms"), (u) => formatInt(u.beds, locale)], [t("floor"), (u) => formatInt(u.floor, locale)], [t("facing"), (u) => t(u.facing)],
  ];
  return (
    <main id="content" className="over-model">
      <ModelWindow className={cn(level === "light" ? "h-(--header)" : units.length ? "h-[62svh]" : "h-[46svh]")} />
      <Band className="min-h-[40svh]">
        <h1>{t("compareTitle")}</h1>
        {units.length === 0 ? <><p className="mt-2 max-w-prose">{t("compareEmpty")}</p><Button asChild className="mt-4"><Link href={`/projects/${project.slug}`}>{t("chooseFlats")}</Link></Button></> : <>
          <p className="mt-1 mb-4">{t("twoShown")}</p>
          <Table>
            <thead><tr><TableHead className="pl-0"><span className="sr-only">{t("type")}</span></TableHead>{units.map((u) => <TableHead key={u.code} scope="col" className="text-xl"><Link href={`/projects/${project.slug}/${u.code}`} className="underline underline-offset-4">{u.code}</Link></TableHead>)}</tr></thead>
            <tbody>
              {level === "light" && <tr><th scope="row" className="border-b py-2.5 pr-3 font-normal text-muted-foreground">{t("plan")}</th>{units.map((u) => <TableCell key={u.code} className="min-w-36"><PlanDrawing plan={planOf(tower, u.floor)} flat={u.code.slice(-1)} turn={0} locale={locale} title={t("planOf", { name: t("flat", { code: u.code }) })} /></TableCell>)}</tr>}
              {rows.map(([label, cell]) => <tr key={label}><th scope="row" className="border-b py-2.5 pr-3 font-normal text-muted-foreground">{label}</th>{units.map((u) => <TableCell key={u.code} className="font-semibold">{cell(u)}</TableCell>)}</tr>)}
              <tr><td />{units.map((u) => <td key={u.code} className="px-3 py-1"><button type="button" className="min-h-11 cursor-pointer underline underline-offset-4" onClick={() => toggleShortlist(u.code)} aria-label={`${t("remove")} ${u.code}`}>{t("remove")}</button></td>)}</tr>
            </tbody>
          </Table></>}
      </Band>
      <Footer demo={project.isDemo} />
    </main>
  );
}

export function ContactScreen({ project }: { project: ProjectView | null }) {
  const { t, locale } = useApp();
  useScene("rest", project);
  return (
    <StageLayout below={<Footer demo={project?.isDemo} />} picture={project && <ProjectFacts project={project} />}>
      <h1>{t("contactTitle")}</h1>
      <p className="mt-1">{t("contactText")}</p>
      {project && <p className="mt-3">{t("address")}: {localText(locale, project.address)}</p>}
      {company.address && <p>{company.address}</p>}
      <div className="my-3 grid gap-2">
        {company.phone && <Button asChild><a href={`tel:${company.phone}`}>{company.phone}</a></Button>}
        {company.whatsapp && <Button asChild variant="outline"><a href={`https://wa.me/${company.whatsapp.replace(/\D/g, "")}`}>WhatsApp {company.whatsapp}</a></Button>}
      </div>
      {!company.phone && !company.whatsapp && !company.address && <p className="mb-5 border-l-2 border-primary pl-3">{t("contactMissing")}</p>}
      <BookingForm />
    </StageLayout>
  );
}
