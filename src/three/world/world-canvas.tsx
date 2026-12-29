"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Locale } from "@/i18n/messages";
import { Director } from "../camera/director";
import { Land } from "../scenes/land";
import { Life } from "../scenes/life";
import { Notes } from "../scenes/notes";
import { OpenedFloor, Tray } from "../scenes/opened";
import { useWorld } from "../store";
import { Picker } from "./picker";
import { Rain } from "./rain";
import { disposeWorld } from "./registry";
import { SkyDome } from "./sky";
import { TagLayer } from "./tags";

/** Counts what one frame costs, for the README and tests. Read with livingModelCost(). */
function Meter() {
  const gl = useThree((s) => s.gl);
  useEffect(() => { gl.info.autoReset = true; Object.assign(window, { livingModelCost: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures }) }); }, [gl]);
  return null;
}

/** One canvas for the whole site. It stays mounted while pages change above it. */
export default function WorldCanvas({ locale, onOpen }: { locale: Locale; onOpen: (id: string) => void }) {
  const level = useWorld((s) => s.level), exploring = useWorld((s) => s.exploring);
  const [ready, setReady] = useState(false);
  const redraw = useRef<() => void>(() => {}), onTags = useCallback(() => redraw.current(), []), blink = useRef<HTMLDivElement>(null);
  const onCut = useCallback(() => { const el = blink.current; if (!el) return; el.style.transition = "none"; el.style.opacity = "1"; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transition = "opacity .55s ease-out"; el.style.opacity = "0"; })); }, []);
  useEffect(() => () => disposeWorld(), []);
  return (
    <>
      <Canvas
        className="world-canvas" style={{ position: "absolute", inset: 0, touchAction: exploring ? "none" : "pan-y", opacity: ready ? 1 : 0, transition: "opacity .6s" }}
        frameloop="demand" dpr={level === "high" ? [1, 2] : [1, 1.4]} shadows={{ type: THREE.PCFShadowMap }}
        gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.92 }}
        camera={{ fov: 38, near: 0.8, far: 1400, position: [-41, 6.4, 80] }}
        onCreated={({ gl, invalidate }) => { redraw.current = invalidate; setReady(true); gl.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); useWorld.getState().setLevel("light"); }, { once: true }); }}
        aria-hidden
      >
        <fog attach="fog" args={["#cfd3cb", 60, 520]} />
        <Director onCut={onCut} />
        <Meter />
        <SkyDome />
        <Land />
        <Life />
        <OpenedFloor locale={locale} />
        <Tray locale={locale} />
        <Notes locale={locale} />
        <Picker locale={locale} onOpen={onOpen} />
        <Rain />
      </Canvas>
      <TagLayer onChange={onTags} />
      <div ref={blink} className="pointer-events-none absolute inset-0 bg-[#14181a]" style={{ opacity: 0 }} aria-hidden />
    </>
  );
}
