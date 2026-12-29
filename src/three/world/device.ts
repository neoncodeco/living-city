import type { DeviceLevel } from "../store";

interface Hints { deviceMemory?: number; connection?: { saveData?: boolean } }

/** Picks a starting level. Visitors can always choose the light version themselves. */
export function detectLevel(): DeviceLevel {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2");
  if (!gl) return "light";
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  const nav = navigator as Navigator & Hints;
  if (nav.connection?.saveData || (nav.deviceMemory ?? 8) <= 2) return "light";
  const small = Math.min(window.innerWidth, window.innerHeight) < 700 || matchMedia("(pointer: coarse)").matches;
  return small || (nav.deviceMemory ?? 8) < 8 || (navigator.hardwareConcurrency ?? 8) < 8 ? "medium" : "high";
}
