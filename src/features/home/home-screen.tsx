"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { statusFill } from "@/features/buildings/inspector";
import { useApp } from "@/features/layout/app-context";
import { Footer } from "@/features/layout/header";
import { SceneControls } from "@/features/layout/scene-controls";
import { Band, ModelWindow } from "@/features/layout/stage-layout";
import { useScene } from "@/features/layout/world-stage";
import { monthYear, ProjectFacts } from "@/features/projects/screens";
import { localText, type MessageKey } from "@/i18n/messages";
import { formatBdt, formatInt, toBanglaDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProjectView } from "@/schemas/property";
import { buildings, floorName, planOf } from "@/three/city/district";
import { roomSize } from "@/three/plan/geometry";
import { featuredUnit, TOUR_STOPS, useWorld } from "@/three/store";

const stops = [1, 2, 3, 4, 5, 6] as const;

export function HomeScreen({ project }: { project: ProjectView }) {
  const { Link, t, locale } = useApp(), story = useRef<HTMLDivElement>(null);
  const stop = useWorld((s) => Math.round(s.tour)), light = useWorld((s) => s.level === "light");
  useScene("tour", project);
  useEffect(() => {
    if (light) return;
    gsap.registerPlugin(ScrollTrigger);
    const st = ScrollTrigger.create({ trigger: story.current, start: "top top", end: "bottom bottom", onUpdate: (self) => useWorld.getState().setTour(self.progress * (TOUR_STOPS - 1)) });
    return () => { st.kill(); useWorld.getState().setTour(0); };
  }, [light]);
  const go = (i: number) => { const el = story.current!, room = el.offsetHeight - innerHeight; scrollTo({ top: el.offsetTop + (room * i) / (TOUR_STOPS - 1), behavior: useWorld.getState().reducedMotion ? "auto" : "smooth" }); };

  const bn = locale === "bn", num = (n: number) => formatInt(n, locale), unit = featuredUnit(project), free = project.units.filter((u) => u.status === "available").length, base = `/projects/${project.slug}`;
  const plan = unit ? planOf(buildings[0], unit.floor) : null, living = plan?.rooms.find((r) => r.flat === unit!.code.slice(-1) && r.key === "living"), size = plan && living ? roomSize(plan, living) : null;
  const words: Record<number, { text: string; link: ReactNode }> = {
    1: { text: t("x1"), link: <Link href="/buildings">{t("openBuilding")}</Link> },
    2: { text: t("x2"), link: <Link href="/buildings">{t("openStreet")}</Link> },
    3: { text: t("x3", { free: num(free), total: num(project.units.length) }), link: <Link href={base}>{t("openTower")}</Link> },
    4: { text: unit ? t("x4", { floor: bn ? floorName(unit.floor, true) : floorName(unit.floor) }) : "", link: <Link href={base}>{t("openTower")}</Link> },
    5: { text: unit && size ? t("x5", { code: unit.code, size: (bn ? toBanglaDigits(size.text) : size.text).replace(" x ", " × "), area: num(size.area) }) : "", link: unit && <Link href={`${base}/${unit.code}`}>{t("openFlat", { code: unit.code })}</Link> },
    6: { text: t("x6"), link: <Link href="/contact">{t("bookVisit")}</Link> },
  };
  const sheet = [[t("sheetPlace"), localText(locale, project.address)], [t("sheetFloors"), t("sheetFloorsValue", { n: num(project.storeys) })], [t("sheetHandover"), monthYear(project.handoverDate, locale)], [t("sheetLeft"), t("sheetLeftValue", { n: num(free), total: num(project.units.length) })]];
  const prices = project.units.flatMap((u) => (u.status === "available" && u.priceBdt ? [u.priceBdt] : []));
  const now = words[Math.min(6, stop + 1)];

  return (
    <main id="content" className="over-model">
      {!light && (
        <div ref={story} style={{ height: `${TOUR_STOPS * 115}svh` }}>
          <ModelWindow className="sticky top-0 flex h-svh flex-col justify-end pt-(--header)">
            {/* The title block of the drawing sheet */}
            <section className="solid border-t border-ink bg-background" aria-label={t("tour")} data-testid="title-block">
              <ol className="grid grid-cols-6 border-b border-ink/40">
                {stops.map((n, i) => <li key={n} className="border-ink/25 not-first:border-l"><button type="button" aria-current={stop === i ? "step" : undefined} onClick={() => go(i)} className="min-h-11 w-full cursor-pointer px-1 text-[15px] leading-tight hover:bg-accent aria-[current=step]:bg-ink aria-[current=step]:text-white sm:text-base">{t(`t${n}` as MessageKey)}</button></li>)}
              </ol>
              <div className="grid lg:grid-cols-[minmax(20rem,1.5fr)_auto_repeat(4,auto)]">
                <div className="px-4 py-3 max-lg:min-h-[7.4rem] lg:pr-8"><p className="max-w-[46ch] leading-snug">{now.text}</p><p className="mt-1 font-semibold text-primary underline underline-offset-4 [&_a]:inline-flex [&_a]:min-h-9 [&_a]:items-center">{now.link}</p></div>
                <div className="flex items-center border-ink/40 px-4 py-2 max-lg:sr-only lg:border-l"><h1 className="text-3xl leading-none">{bn ? project.nameBn : project.name}</h1></div>
                {sheet.map(([k, v], i) => <dl key={k} className={cn("border-ink/40 px-4 py-3 leading-snug max-lg:hidden lg:border-l", i > 0 && i < 3 && "max-xl:hidden")}><dt className="text-[15px] text-muted-foreground">{k}</dt><dd className="max-w-44 font-semibold">{v}</dd></dl>)}
                <p className="flex justify-between gap-4 border-t border-ink/40 px-4 py-2 font-semibold lg:hidden"><span>{bn ? project.nameBn : project.name}</span><span>{t("sheetLeft")}: {t("sheetLeftValue", { n: num(free), total: num(project.units.length) })}</span></p>
              </div>
              <SceneControls camera={false} className="max-sm:[&>div]:hidden" />
            </section>
          </ModelWindow>
        </div>
      )}
      {light && <div className="h-[52svh]" />}
      <Band id="schedule">
        <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[1fr_1fr]">
          <div>
            {light && <h1 className="mb-4">{bn ? project.nameBn : project.name}</h1>}<h2>{t("schedule")}</h2>
            <p className="mt-1 mb-4">{t("scheduleText")}{prices.length ? ` ${t("fromPrice", { price: formatBdt(Math.min(...prices), locale) })}${bn ? "।" : "."}` : ""}</p>
            <Schedule project={project} />
          </div>
          <div>
            <ProjectFacts project={project} />
            <h2 className="mt-10 mb-1">{t("around")}</h2><p>{t("aroundText", { n: num(buildings.length) })}</p>
            <Button asChild variant="outline" className="mt-4"><Link href="/buildings">{t("openBuilding")}</Link></Button>
          </div>
        </div>
      </Band>
      <Footer demo={project.isDemo} />
    </main>
  );
}

/** All flats laid out as they stand in the building, one row to a floor. */
function Schedule({ project }: { project: ProjectView }) {
  const { Link, t, locale } = useApp(), floors = [...new Set(project.units.map((u) => u.floor))].sort((a, b) => b - a);
  return (
    <table className="w-full table-fixed border border-ink text-center">
      <thead className="sr-only"><tr><th>{t("floor")}</th>{["A", "B", "C", "D"].map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{floors.map((f) => <tr key={f}><th scope="row" className="w-10 border-b border-ink/40 font-normal text-muted-foreground">{formatInt(f, locale)}</th>{project.units.filter((u) => u.floor === f).map((u) => (
        <td key={u.id} className="border-b border-l border-ink/40 p-0"><Link href={`/projects/${project.slug}/${u.code}`} className="block px-1 py-1.5 leading-tight hover:bg-accent"><span className="flex items-center justify-center gap-1.5 font-semibold"><svg viewBox="0 0 10 10" className="size-2.5 shrink-0" aria-hidden><rect x=".5" y=".5" width="9" height="9" fill={statusFill[u.status]} stroke="#1d2326" /></svg>{u.code}</span><span className="block text-[14px]">{u.status === "available" ? formatBdt(u.priceBdt, locale).replace("Call for price", "Call") : t(u.status)}</span></Link></td>
      ))}</tr>)}</tbody>
    </table>
  );
}
