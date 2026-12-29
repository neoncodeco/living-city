"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useApp } from "@/features/layout/app-context";
import { formatInt, toBanglaDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import { matchesFilters } from "@/schemas/filters";
import type { UnitView } from "@/schemas/property";
import { floorName, floorUse, heightOf, homesIn, kindNames, planOf, type Building } from "@/three/city/district";
import { flatSize, roomSize } from "@/three/plan/geometry";
import { roomsOf, useWorld, type LookMode } from "@/three/store";
import { localText } from "@/i18n/messages";
import { floorHolds, holds, looksTo, roofHolds, roomName } from "./facts";
import { PlanDrawing } from "./plan-drawing";

export const statusFill = { available: "#f0b93f", booked: "#9aa29f", sold: "#1d2326" };

export function BuildingFacts({ b }: { b: Building }) {
  const { t, locale } = useApp(), i = locale === "bn" ? 1 : 0, homes = homesIn(b), n = (v: number) => formatInt(v, locale);
  const rows = [[t("kind"), kindNames[b.kind][i]], [t("street"), localText(locale, b.street)], [t("storeys"), n(b.storeys)], [t("perFloor"), homes ? n(b.perFloor) : t("noFlats")], ...(homes ? [[t("homes"), n(homes)]] : []), [t("height"), t("metres", { n: n(Math.round(heightOf(b))) })]];
  return <dl className="grid grid-cols-[auto_1fr] gap-x-5 border-y border-ink py-2">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>;
}

/** The building in section: roof at the top, ground at the bottom. Each line opens that floor. */
export function FloorStack({ b, units }: { b: Building; units?: UnitView[] }) {
  const { t, locale } = useApp(), { floor: open, filters, pickFloor } = useWorld();
  const floors = Array.from({ length: b.storeys }, (_, i) => b.storeys - 1 - i);
  return (
    <div>
      <h2 className="mb-2">{t("floorsHeld")}</h2>
      <ol className="border border-ink" data-testid="floor-stack">
        <li className="flex min-h-10 items-center justify-between gap-3 border-b px-3 text-[15px] text-muted-foreground"><span>{t("roof")}</span><span className="text-right">{roofHolds(b, locale)}</span></li>
        {floors.map((f) => {
          const own = units?.filter((u) => u.floor === f) ?? [], free = own.filter((u) => u.status === "available").length;
          return (
            <li key={f} className="border-b border-ink/40 last:border-b-0">
              <button type="button" data-floor={f} aria-pressed={open === f} onClick={() => pickFloor(open === f ? null : f)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-3 text-left hover:bg-accent aria-pressed:bg-ink aria-pressed:text-white">
                <span className="font-semibold whitespace-nowrap">{floorName(f, locale === "bn")}</span>
                {own.length ? <span className="flex items-center gap-2 text-[15px]"><span>{t("available")}: {formatInt(free, locale)}</span><svg viewBox="0 0 62 14" className="h-3.5 w-[62px]" aria-hidden>{own.map((u, i) => <rect key={u.id} x={i * 16 + 0.5} y=".5" width="13" height="13" fill={statusFill[u.status]} opacity={matchesFilters(u, filters) ? 1 : 0.2} stroke={open === f ? "#fff" : "#1d2326"} strokeWidth="1" />)}</svg></span> : <span className="text-right text-[15px]">{floorHolds(b, f, locale)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const modes: LookMode[] = ["model", "plan", "walk"];
export function ModeSwitch() {
  const { t } = useApp(), { mode, level, setMode } = useWorld();
  if (level === "light") return null;
  return <div role="group" aria-label={t("view")} className="grid grid-cols-[auto_auto_1fr] border border-ink">{modes.map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className="min-h-11 cursor-pointer border-ink px-4 font-semibold not-first:border-l hover:bg-accent aria-pressed:bg-ink aria-pressed:text-white">{t(m)}</button>)}</div>;
}

/** Everything about the open floor: its plan, its flats and, in a flat, room by room. */
export function OpenFloorPanel({ b, units, children, only = false }: { b: Building; units?: UnitView[]; children?: ReactNode; /** One flat's own page: no switching to its neighbours. */ only?: boolean }) {
  const { t, locale } = useApp(), { floor, flat, room, mode, level, pickFlat, pickRoom } = useWorld();
  const top = useRef<HTMLDivElement>(null), bn = locale === "bn", num = (s: string) => (bn ? toBanglaDigits(s) : s).replace(" x ", " × ");
  // A choice is answered at the top of the sheet; on phones, by the model above it.
  useEffect(() => {
    if (floor === null) return;
    if (innerWidth >= 1024) top.current?.closest("[data-sheet]")?.scrollTo({ top: 0 });
    else if (level !== "light" && document.querySelector("[data-model-window]")!.getBoundingClientRect().bottom < innerHeight * 0.4) scrollTo({ top: 0, behavior: useWorld.getState().reducedMotion ? "auto" : "smooth" });
    else if (level === "light") top.current?.scrollIntoView({ block: "nearest" });
  }, [floor, flat, mode, level]);
  if (floor === null) return null;
  const plan = planOf(b, floor), home = plan.flats.find((f) => f.id === flat), isFlats = floorUse(b, floor) === "flats";
  const list = roomsOf(b, floor, flat).filter((r) => (home ? true : r.key !== "duct" && r.key !== "stair")), current = list.find((r) => r.id === room) ?? null, at = current ? list.indexOf(current) : -1;
  const step = (d: number) => pickRoom(list[(at + d + list.length) % list.length].id);
  const title = home ? t("flat", { code: home.name }) : floorName(floor, bn), size = home ? flatSize(plan, home.id) : null;
  return (
    <div ref={top} data-testid="open-floor">
      {children}
      {size && <p data-testid="flat-size">{b.index === 0 ? t("floorInside", { rooms: formatInt(size.rooms, locale) }) : t("flatSize", { gross: formatInt(size.gross, locale), rooms: formatInt(size.rooms, locale) })}</p>}
      {!home && <p>{floorHolds(b, floor, locale)}</p>}
      {isFlats && !only && plan.flats.length > 1 && (
        <div className="mt-3" role="group" aria-label={t("chooseFlat")}><div className="flex border border-ink [&>*]:flex-1 [&>*+*]:border-l [&>*+*]:border-ink">
          {plan.flats.map((f) => { const u = units?.find((q) => q.code === f.name); return <button key={f.id} type="button" data-flat={f.name} aria-pressed={flat === f.id} onClick={() => pickFlat(flat === f.id ? null : f.id)} className="min-h-11 cursor-pointer px-1 py-1 leading-tight font-semibold hover:bg-accent aria-pressed:bg-ink aria-pressed:text-white">{f.name}{u && <span className="block text-[14px] font-normal">{t(u.status)}</span>}</button>; })}
        </div></div>
      )}
      <div className="mt-3"><ModeSwitch /></div>
      {current && (
        <div className="mt-3 border border-ink" data-testid="room-detail">
          <div className="px-3 pt-2.5 pb-2"><h3 className="text-xl">{roomName(current, locale)}</h3>
            <p className="font-semibold tabular-nums">{t("roomSize", { size: num(roomSize(plan, current).text), area: formatInt(roomSize(plan, current).area, locale) })}</p>
            <p>{looksTo(b, plan, current, locale)}</p><p>{holds(plan, current, locale)}</p></div>
          <div className="grid grid-cols-2 border-t border-ink"><button type="button" className="min-h-11 cursor-pointer font-semibold hover:bg-accent" onClick={() => step(-1)}>{t("prevRoom")}</button><button type="button" className="min-h-11 cursor-pointer border-l border-ink font-semibold hover:bg-accent" onClick={() => step(1)}>{t("nextRoom")}</button></div>
        </div>
      )}
      {mode !== "plan" || level === "light" || innerWidth < 1024 ? <PlanDrawing plan={plan} flat={home?.id} selected={room} turn={b.turn} locale={locale} title={t("planOf", { name: title })} onRoom={pickRoom} onFlat={(id) => pickFlat(id)} className="mt-4" /> : null}
      {(home || !isFlats) && <>
        <h2 className="mt-5 mb-1">{t("rooms")}</h2>
        <ul className="border-t border-ink" data-testid="room-list">{list.map((r) => { const s = roomSize(plan, r); return <li key={r.id} className="border-b"><button type="button" data-room={r.id} aria-pressed={room === r.id} onClick={() => pickRoom(r.id)} className={cn("grid min-h-11 w-full cursor-pointer grid-cols-[1fr_auto_4.6rem] items-center gap-x-3 px-1 text-left hover:bg-accent aria-pressed:bg-ink aria-pressed:text-white")}><span className="font-semibold">{roomName(r, locale)}</span><span className="tabular-nums">{num(s.text)}</span><span className="text-right tabular-nums">{formatInt(s.area, locale)} {t("sqft")}</span></button></li>; })}</ul>
      </>}
    </div>
  );
}

/** The way back up: building, floor, flat. */
export function Trail({ b, extra }: { b: Building; extra?: ReactNode }) {
  const { t, locale } = useApp(), { floor, flat, pickFloor, pickFlat } = useWorld(), link = "min-h-11 cursor-pointer underline underline-offset-4";
  return <div className="-mt-2 flex flex-wrap items-center gap-x-4">{extra}{floor !== null && <button type="button" className={link} onClick={() => pickFloor(null)}>{t("allFloors")}</button>}{flat !== null && planOf(b, floor!).flats.length > 1 && <button type="button" className={link} onClick={() => pickFlat(null)}>{floorName(floor!, locale === "bn")}</button>}</div>;
}
