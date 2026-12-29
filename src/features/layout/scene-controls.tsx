"use client";

import { useEffect, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { formatHour } from "@/lib/dhaka-time";
import { cn } from "@/lib/utils";
import { currentHour, useWorld } from "@/three/store";
import { useApp } from "./app-context";
import { chooseLight } from "./world-stage";

const cell = "flex min-h-11 cursor-pointer items-center border-ink/25 px-3 text-base whitespace-nowrap hover:bg-accent disabled:cursor-default disabled:text-muted-foreground disabled:hover:bg-transparent";

/** Time, weather, motion and camera, as one ruled strip along the foot of the model. */
export function SceneControls({ camera = true, className }: { camera?: boolean; className?: string }) {
  const { t, locale } = useApp();
  const { level, hourOverride, rain, moving, exploring, slow, mode, setHour, setRain, setMoving, setExploring, resetView, zoomBy } = useWorld();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(currentHour(null));
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);
  if (level === "light" || level === null) return null;
  const hour = hourOverride ?? now ?? 12, bn = locale === "bn";
  return (
    <div className={cn("solid flex flex-wrap items-stretch border-t border-ink bg-background text-ink [&>*+*]:border-l", className)}>
      <div className="flex min-w-60 flex-1 items-center gap-3 px-4 max-sm:basis-full max-sm:border-b">
        <span className="w-24 shrink-0 tabular-nums">{now === null ? "" : formatHour(hour, bn)}</span>
        <Slider aria-label={t("time")} aria-valuetext={formatHour(hour, bn)} min={0} max={23.75} step={0.25} value={[hour]} onValueChange={([v]) => setHour(v)} />
      </div>
      <button type="button" className={cn(cell, "max-xl:hidden")} disabled={hourOverride === null} onClick={() => setHour(null)}>{t("live")}</button>
      <label className={cn(cell, "gap-2 max-sm:flex-1 max-sm:border-l-0!")}>{t("rain")}<Switch checked={rain} onCheckedChange={setRain} /></label>
      <button type="button" className={cn(cell, "justify-center max-sm:flex-1")} onClick={() => setMoving(!moving)}>{t(moving ? "pause" : "play")}</button>
      {camera && mode !== "plan" && <>
        {mode !== "walk" && <><button type="button" className={cn(cell, "pointer-coarse:hidden")} onClick={() => zoomBy(0.82)}>{t("closer")}</button><button type="button" className={cn(cell, "pointer-coarse:hidden")} onClick={() => zoomBy(1.22)}>{t("further")}</button></>}
        <button type="button" className={cn(cell, "max-sm:hidden")} onClick={resetView}>{t("reset")}</button>
        <button type="button" className={cn(cell, "hidden justify-center pointer-coarse:flex max-sm:flex-1", exploring && "bg-ink text-white hover:bg-ink")} aria-pressed={exploring} onClick={() => setExploring(!exploring)}>{t(exploring ? "exploreDone" : "explore")}</button>
      </>}
      {slow && <button type="button" className={cn(cell, "whitespace-normal")} onClick={() => chooseLight(true)}>{t("slow")}</button>}
    </div>
  );
}
