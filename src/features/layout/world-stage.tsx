"use client";

import { lazy, Suspense, useCallback, useEffect } from "react";
import type { ProjectView } from "@/schemas/property";
import { buildingById } from "@/three/city/district";
import { useWorld, type LookMode, type ViewKind } from "@/three/store";
import { useApp } from "./app-context";
import { detectLevel } from "@/three/world/device";

const WorldCanvas = lazy(() => import("@/three/world/world-canvas"));
const LEVEL_KEY = "living-model-level";
const TRAY_KEY = "living-model-tray";

export const storage = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* private mode: the choice lasts for this visit only */ } },
};
export function chooseLight(on: boolean) {
  storage.set(LEVEL_KEY, on ? "light" : "auto");
  const level = on ? "light" : detectLevel();
  useWorld.getState().setLevel(level);
  return level;
}

/** Holds the shared canvas. Without WebGL 2, or by choice, a still picture takes its place. */
export function WorldStage({ poster }: { poster: string }) {
  const level = useWorld((s) => s.level), { locale, navigate } = useApp();
  // Every building has its own page, so a click in the model and a link in the list lead to the same place.
  const open = useCallback((id: string) => navigate(buildingPath(id)), [navigate]);
  useEffect(() => {
    const s = useWorld.getState();
    // Handy while developing: livingModel.getState() in the browser console, or on any build opened with #debug.
    if (process.env.NODE_ENV === "development" || location.hash === "#debug") Object.assign(window, { livingModel: useWorld });
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => s.setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    if (!s.level) s.setLevel(storage.get(LEVEL_KEY) === "light" ? "light" : detectLevel());
    const saved = storage.get(TRAY_KEY);
    if (saved && !s.shortlist.length) s.setShortlist(saved.split(",").filter(Boolean));
    const stop = useWorld.subscribe((now, was) => { if (now.shortlist !== was.shortlist) storage.set(TRAY_KEY, now.shortlist.join(",")); });
    return () => { stop(); query.removeEventListener("change", sync); };
  }, []);
  return (
    <div className="fixed inset-x-0 top-(--header) bottom-0 z-0 bg-[#9ea7a8]" data-level={level ?? "pending"}>
      {/* eslint-disable-next-line @next/next/no-img-element -- also used by the standalone preview */}
      {level === "light" && <img src={poster} alt="" className="absolute inset-0 size-full object-cover" />}
      {level && level !== "light" && <Suspense><WorldCanvas locale={locale} onOpen={open} /></Suspense>}
    </div>
  );
}

export const buildingPath = (id: string) => (id === "nodirpar" ? "/projects/nodirpar" : `/buildings/${id}`);

/** Tells the model which place this page is about. */
export function useScene(view: ViewKind, project: ProjectView | null, at: { building?: string | null; floor?: number | null; flat?: string | null; mode?: LookMode } = {}) {
  const { building = null, floor = null, flat = null, mode = "model" } = at;
  useEffect(() => { useWorld.getState().setProject(project); }, [project]);
  useEffect(() => { useWorld.getState().show(view, { building: buildingById(building) ? building : null, floor, flat, mode }); }, [view, building, floor, flat, mode]);
}
