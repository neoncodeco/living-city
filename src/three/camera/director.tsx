"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { matchesFilters } from "@/schemas/filters";
import { buildings, floorY, footprint, frontOf, buildingById, planOf, toWorld } from "../city/district";
import { centre, outward } from "../plan/geometry";
import { useWorld } from "../store";
import { stateData, touchState, touchUnits, uniforms, unitData } from "../world/city-state";
import { emptySky, skyAt } from "../world/sky";
import { inTheWay, shotFor, type Shot } from "./views";

/** Values shared by the moving parts. Only the director writes to them. */
export const motion = {
  /** How far the open floor has slid out, 0 to 1, and the space between floors in metres. */
  drawer: 0, gap: 0,
  hour: 12, rain: 0,
  /** Something still has to settle. */
  busy: false,
  /** Parts that cast shadows were added or moved. */
  castersChanged: false,
};
const orbit = { az: 0, polar: 0, targetAz: 0, targetPolar: 0 };
export const toward = (from: number, to: number, speed: number, dt: number) => { const next = from + (to - from) * (1 - Math.exp(-speed * dt)); return Math.abs(next - to) < 0.0006 * Math.max(1, Math.abs(to)) ? to : next; };
const shadowSize = { high: 3072, medium: 1536, light: 512 };
const LOW = 0.03;
const warm = new THREE.Color("#fff3e0");

export function Director({ onCut }: { onCut: () => void }) {
  const { camera, gl, scene, size, invalidate } = useThree();
  const sun = useRef<THREE.DirectionalLight>(null), lamp = useRef<THREE.PointLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const level = useWorld((s) => s.level) ?? "medium";
  const sky = useMemo(() => emptySky(), []), lightTarget = useMemo(() => new THREE.Object3D(), []);
  const work = useMemo(() => ({ goal: new THREE.Vector3(), look: new THREE.Vector3(), sph: new THREE.Spherical(), dir: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []);
  const state = useRef({ started: false, clock: 0, pos: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), fov: 36, shift: new THREE.Vector2(), zoom: 1, focus: 90, shadowKey: "", cut: "", wasBusy: false, frames: 0, spent: 0, open: "", timer: 0 as ReturnType<typeof setTimeout> | 0, low: new Set<string>(), lowKey: "" });

  // Any change of choice needs new frames.
  useEffect(() => useWorld.subscribe((s, was) => { if (s.resetCount !== was.resetCount) { orbit.targetAz = orbit.targetPolar = 0; if (s.mode === "walk" || was.mode === "walk") orbit.az = orbit.polar = 0; } invalidate(); }), [invalidate]);
  useEffect(() => {
    const wake = () => invalidate(), id = setInterval(wake, 60_000), m = state.current;
    document.addEventListener("visibilitychange", wake);
    return () => { clearInterval(id); if (m.timer) clearTimeout(m.timer); document.removeEventListener("visibilitychange", wake); };
  }, [invalidate]);

  useEffect(() => {
    const el = gl.domElement, touches = new Map<number, [number, number]>();
    let pinch = 0;
    const can = (e: PointerEvent) => { const s = useWorld.getState(); return s.view !== "tour" && s.mode !== "plan" && (e.pointerType === "mouse" || s.exploring); };
    const down = (e: PointerEvent) => { if (can(e)) { touches.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; } };
    const move = (e: PointerEvent) => {
      const last = touches.get(e.pointerId);
      if (!last) return;
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      const walk = useWorld.getState().mode === "walk", k = walk ? -0.0042 : 0.006;
      if (touches.size === 1) { orbit.targetAz -= (e.clientX - last[0]) * k; orbit.targetPolar = THREE.MathUtils.clamp(orbit.targetPolar - (e.clientY - last[1]) * (walk ? -0.0035 : 0.004), -0.8, 0.8); }
      else { const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) useWorld.getState().zoomBy(pinch / d); pinch = d; }
      invalidate();
    };
    const up = (e: PointerEvent) => { touches.delete(e.pointerId); pinch = 0; };
    el.addEventListener("pointerdown", down); window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { el.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, [gl, invalidate]);
  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; state.current.shadowKey = ""; }, [gl, level]);

  // Status of the Nodirpar flats drives the light in the tower's windows.
  const project = useWorld((s) => s.project), filters = useWorld((s) => s.filters);
  useEffect(() => {
    unitData.fill(3);
    for (const u of project?.units ?? []) { const i = (u.floor - 1) * 4 + "ABCD".indexOf(u.code.slice(-1)); if (i >= 0 && i < 64) unitData[i * 4] = matchesFilters(u, filters) ? { available: 0, booked: 1, sold: 2 }[u.status] : 3; }
    touchUnits(); invalidate();
  }, [project, filters, invalidate]);

  // Runs before the parts, so they read this frame's values.
  useFrame((_, rawDelta) => {
    const s = useWorld.getState(), m = state.current, dt = Math.min(rawDelta, 0.12);
    const shot: Shot = shotFor(s);
    const cut = m.started && shot.cut !== m.cut, jump = !m.started || s.reducedMotion || cut;
    if (cut && !s.reducedMotion) onCut();
    m.cut = shot.cut;
    // Judge speed only between two frames of continuous movement, after the intro.
    if (m.wasBusy && s.introDone && rawDelta < 1) { m.frames++; m.spent += rawDelta; if (m.spent > 3) { if (m.frames / m.spent < 18 && !s.slow) s.reportSlow(); m.frames = m.spent = 0; } }
    motion.busy = false;
    if (s.moving && s.onScreen && !document.hidden) uniforms.uTime.value += Math.min(rawDelta, 0.1);

    /* Intro: houses rise from their plots, nearest the tower first. */
    if (!s.introDone) { m.clock = s.reducedMotion ? 99 : m.clock + Math.min(rawDelta, 0.2); if (m.clock > 3.6) s.finishIntro(); motion.busy = true; }

    /* Which floor is open, and who has to make room */
    const openKey = shot.open ? `${shot.open.building}/${shot.open.floor}` : "";
    if (openKey !== m.open) { if (s.view !== "tour") motion.drawer = 0; m.open = openKey; motion.castersChanged = true; }
    const drawerGoal = shot.open && !shot.walk ? 1 : 0;
    motion.drawer = jump && s.reducedMotion ? drawerGoal : shot.walk ? 0 : toward(motion.drawer, drawerGoal, 3.6, dt);
    if (motion.drawer !== drawerGoal && !shot.walk) motion.busy = true;
    motion.gap = jump ? shot.gap : toward(motion.gap, shot.gap, 4, dt);
    if (motion.gap !== shot.gap) motion.busy = true;
    const lowKey = `${openKey}|${s.building}|${s.mode}|${s.flat}|${s.view}|${s.view === "tour" ? s.tour.toFixed(1) : ""}|${shot.walk}`;
    if (lowKey !== m.lowKey) { m.low = inTheWay(shot); m.lowKey = lowKey; }
    let changed = false;
    for (const b of buildings) {
      const i = b.index * 4, up = s.introDone ? 1 : THREE.MathUtils.smoothstep(m.clock - Math.hypot(b.x, b.z) * 0.013 - 0.15, 0, 1), goal = (m.low.has(b.id) ? LOW : 1) * Math.max(LOW, up);
      const r = jump || !s.introDone ? goal : toward(stateData[i], goal, 6, dt), g = b.id === s.building && s.view !== "tour" ? motion.gap : 0, h = shot.open?.building === b.id ? shot.open.floor : -1, a = toward(stateData[i + 3], s.hover === b.id ? 1 : 0, 14, dt);
      if (r !== goal || a !== (s.hover === b.id ? 1 : 0)) motion.busy = true;
      if (stateData[i] !== r || stateData[i + 1] !== g || stateData[i + 2] !== h) motion.castersChanged = true;
      if (stateData[i] !== r || stateData[i + 1] !== g || stateData[i + 2] !== h || stateData[i + 3] !== a) { stateData[i] = r; stateData[i + 1] = g; stateData[i + 2] = h; stateData[i + 3] = a; changed = true; }
    }
    if (changed) touchState();
    const clearGoal = shot.open && !shot.walk ? 1 : 0, host = shot.open ? buildingById(shot.open.building) : null;
    if (host && clearGoal) { const f = footprint(host, 4), [fx, fz] = frontOf(host), t = host.d + 34; uniforms.uClear.value.set(Math.min(f.x, f.x + fx * t), Math.min(f.z, f.z + fz * t), Math.max(f.x + f.w, f.x + f.w + fx * t), Math.max(f.z + f.d, f.z + f.d + fz * t)); }
    const cl = jump ? clearGoal : toward(uniforms.uClearAmount.value, clearGoal, 6, dt);
    if (cl !== uniforms.uClearAmount.value) motion.castersChanged = true;
    if (cl !== clearGoal) motion.busy = true;
    uniforms.uClearAmount.value = cl;

    /* Camera */
    const aspect = size.width / size.height, portrait = aspect < 0.85, wide = size.width >= 900;
    m.zoom = jump ? s.zoom : toward(m.zoom, s.zoom, 6, dt);
    const reach = shot.walk ? 1 : (portrait ? (shot.plan ? 1.42 : s.view === "compare" ? 2.3 : s.view === "tour" ? 1.12 : 1.5) : aspect < 1.3 ? 1.2 : 1) * m.zoom, speed = s.view === "tour" ? 6 : 3.2;
    work.goal.fromArray(shot.pos); work.look.fromArray(shot.target); work.up.set(0, 1, 0);
    if (shot.plan) work.up.fromArray(shot.plan);
    if (jump) { m.pos.copy(work.goal); m.target.copy(work.look); m.up.copy(work.up); m.fov = shot.fov; } else { const k = 1 - Math.exp(-speed * dt); m.pos.lerp(work.goal, k); m.target.lerp(work.look, k); m.up.lerp(work.up, k).normalize(); m.fov = toward(m.fov, shot.fov, speed, dt); }
    orbit.az = jump ? orbit.targetAz : toward(orbit.az, orbit.targetAz, 9, dt); orbit.polar = jump ? orbit.targetPolar : toward(orbit.polar, orbit.targetPolar, 9, dt);
    const cam = camera as THREE.PerspectiveCamera;
    cam.up.copy(m.up);
    if (shot.walk) {
      work.sph.setFromVector3(work.dir.copy(m.target).sub(m.pos)); work.sph.theta += orbit.az; work.sph.phi = THREE.MathUtils.clamp(work.sph.phi + orbit.polar, 0.35, 2.7);
      cam.position.copy(m.pos); cam.lookAt(work.dir.setFromSpherical(work.sph).add(m.pos));
    } else if (shot.plan) { cam.position.copy(m.pos).sub(m.target).multiplyScalar(reach).add(m.target); cam.lookAt(m.target); }
    else {
      work.sph.setFromVector3(work.dir.copy(m.pos).sub(m.target)); work.sph.theta += orbit.az; work.sph.phi = THREE.MathUtils.clamp(work.sph.phi + orbit.polar, 0.05, 1.5); work.sph.radius *= reach;
      cam.position.setFromSpherical(work.sph).add(m.target); cam.position.y = Math.max(cam.position.y, 1.7); cam.lookAt(m.target);
    }
    // Upright screens see less to the sides, so the first stop is slid over to keep the tower in view
    const shiftX = wide ? shot.shift : portrait && s.view === "tour" ? -0.2 * Math.max(0, 1 - s.tour * 1.5) : 0, shiftY = s.view === "tour" ? (wide ? 0.085 : 0.1) : s.view === "compare" ? 0.17 : wide ? 0 : 0.24;
    m.shift.x = jump ? shiftX : toward(m.shift.x, shiftX, 4, dt); m.shift.y = jump ? shiftY : toward(m.shift.y, shiftY, 4, dt);
    cam.fov = shot.walk ? (portrait ? 84 : m.fov) : portrait ? m.fov * 1.18 : m.fov;
    cam.near = shot.walk ? 0.04 : 0.8; cam.far = 1400;
    cam.setViewOffset(size.width, size.height, m.shift.x * size.width, m.shift.y * size.height, size.width, size.height);
    // Labels are placed before the renderer would refresh this.
    cam.updateMatrixWorld();
    if (m.pos.distanceToSquared(work.goal) > 0.0005 || m.target.distanceToSquared(work.look) > 0.0005 || m.up.distanceToSquared(work.up) > 0.0001 || m.fov !== shot.fov || orbit.az !== orbit.targetAz || orbit.polar !== orbit.targetPolar || m.zoom !== s.zoom || m.shift.x !== shiftX || m.shift.y !== shiftY) motion.busy = true;

    /* Time, light and weather */
    let gap = shot.hour - motion.hour; if (gap > 12) gap -= 24; if (gap < -12) gap += 24;
    motion.hour = jump || Math.abs(gap) < 0.01 ? shot.hour : (motion.hour + gap * (1 - Math.exp(-(s.hourOverride === null ? 4 : 14) * dt)) + 24) % 24;
    motion.rain = jump && !cut ? Number(s.rain) : toward(motion.rain, Number(s.rain), 1.6, dt);
    if (motion.hour !== shot.hour || motion.rain !== Number(s.rain)) motion.busy = true;
    skyAt(motion.hour, motion.rain, sky);
    uniforms.uHour.value = motion.hour; uniforms.uNight.value = sky.night; uniforms.uWet.value = motion.rain; uniforms.uGrille.value = level === "high" ? 1 : 0;
    uniforms.uSkyTop.value.copy(sky.top); uniforms.uHaze.value.copy(sky.haze); uniforms.uSunColor.value.copy(sky.sun); uniforms.uSunDir.value.copy(sky.night > 0.8 ? sky.dir : sky.real);
    const fog = scene.fog as THREE.Fog | null, dist = cam.position.distanceTo(m.target);
    if (fog) { fog.color.copy(sky.haze); fog.near = (shot.plan ? 900 : 55 + dist * 0.55) * (1 - motion.rain * 0.45); fog.far = (shot.plan ? 1300 : 470 + dist) * (1 - motion.rain * 0.4); }
    scene.environmentIntensity = sky.env * (shot.walk ? 0.8 : 1);
    const light = sun.current, dome = hemi.current;
    if (light && dome) {
      m.focus = jump ? shot.focus : toward(m.focus, shot.focus, 5, dt);
      light.color.copy(sky.sun); light.intensity = sky.sunI; light.target = lightTarget;
      // Whole texel steps keep shadow edges from crawling while the camera flies
      const texel = (2 * m.focus) / shadowSize[level]; lightTarget.position.set(Math.round(m.target.x / texel) * texel, m.target.y, Math.round(m.target.z / texel) * texel); lightTarget.updateMatrixWorld();
      light.position.copy(lightTarget.position).addScaledVector(sky.dir, 210); light.shadow.intensity = 1 - motion.rain * 0.65;
      const c = light.shadow.camera; c.left = c.bottom = -m.focus; c.right = c.top = m.focus; c.near = 10; c.far = 480; c.updateProjectionMatrix(); light.shadow.normalBias = Math.max(0.018, m.focus / 900);
      // Indoors, light bounces off the floor and pale walls, so the ceiling is not left brown
      dome.color.copy(sky.fill); if (shot.walk) dome.color.lerp(warm, 0.7); dome.groundColor.set(shot.walk ? "#d8cdbb" : "#6b5b46").multiplyScalar(1 - sky.night * (shot.walk ? 0.35 : 0.6)); dome.intensity = sky.hemi * (shot.walk ? 1.25 : 1);
    }
    // Indoors, daylight falls off from the window; after dark the same light becomes the ceiling lamp
    const inner = lamp.current;
    if (inner) {
      const roomId = shot.walk && shot.open ? shot.cut.slice(`walk-${shot.open.building}-${shot.open.floor}-`.length) : "", b = shot.open && buildingById(shot.open.building);
      inner.intensity = 0;
      if (roomId && b && shot.open) {
        const plan = planOf(b, shot.open.floor), r = plan.rooms.find((q) => q.id === roomId), dark = sky.night > 0.45;
        if (r) {
          const win = plan.windows.filter((w) => w.room === r.id).sort((p, q) => q.w - p.w)[0], y = floorY(b, shot.open.floor);
          const [x, z] = dark || !win ? toWorld(b, ...centre(r)) : toWorld(b, win.x - outward[win.side][0] * 0.75, win.z - outward[win.side][1] * 0.75);
          inner.position.set(x, y + (dark || !win ? 2.35 : 1.75), z); inner.color.set(dark || !win ? "#ffd2a0" : "#f3f1e8"); inner.intensity = dark ? 7 : win ? 7.5 : 4;
        }
      }
    }
    m.started = true;
  }, -2);

  // Runs after the parts: refresh shadows only when something that casts them moved.
  useFrame(() => {
    const m = state.current, s = useWorld.getState();
    const key = [motion.hour.toFixed(2), m.focus.toFixed(1), m.target.x.toFixed(1), m.target.y.toFixed(1), m.target.z.toFixed(1), motion.drawer.toFixed(3), motion.gap.toFixed(2), s.view === "tour" ? s.tour.toFixed(2) : "", s.introDone].join("|");
    if (key !== m.shadowKey || motion.castersChanged) { gl.shadowMap.needsUpdate = true; m.shadowKey = key; motion.castersChanged = false; }
    const running = s.moving && s.onScreen && !document.hidden;
    m.wasBusy = motion.busy || (running && level === "high");
    if (motion.busy || (running && level === "high")) invalidate();
    // Phones draw street life at up to 30 frames a second to spare the battery
    else if (running && !m.timer) m.timer = setTimeout(() => { m.timer = 0; invalidate(); }, 26);
  }, 0);

  return (<>
    <hemisphereLight ref={hemi} />
    <directionalLight ref={sun} castShadow shadow-mapSize={[shadowSize[level], shadowSize[level]]} shadow-bias={-0.0003} shadow-radius={2.4} key={level} />
    <primitive object={lightTarget} />
    <pointLight ref={lamp} intensity={0} distance={11} decay={1.6} />
  </>);
}
