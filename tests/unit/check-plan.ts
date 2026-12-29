import { box, clearRect, doorZone, inside, overlap, sharedEdge, sideEdge } from "@/three/plan/geometry";
import { isHabitable, type FloorPlan } from "@/three/plan/types";

const smallest: Record<string, [number, number]> = { bed: [2.35, 5.8], living: [2.7, 9], kitchen: [1.5, 3], bath: [1.3, 2], hall: [0.95, 1.2], dining: [2, 5], veranda: [0.8, 1.2] };

/** Every fault in a plan, in words. An empty list means it is sound. */
export function checkPlan(p: FloorPlan): string[] {
  const out: string[] = [];
  const by = (id: string) => p.rooms.find((r) => r.id === id);
  const inner = p.rooms.filter((r) => r.key !== "veranda");
  const covered = inner.reduce((a, r) => a + r.w * r.d, 0);
  if (Math.abs(covered - p.w * p.d) > 0.05) out.push(`rooms cover ${covered.toFixed(2)} of ${(p.w * p.d).toFixed(2)} m2`);
  for (const r of p.rooms) {
    if (p.rooms.filter((q) => q.id === r.id).length > 1) out.push(`${r.id} is used twice`);
    for (const q of p.rooms) if (q.id > r.id && overlap(r, q)) out.push(`${r.id} overlaps ${q.id}`);
    if (r.key !== "veranda" && (Math.abs(r.x) > p.w / 2 + 1e-3 || Math.abs(r.x + r.w) > p.w / 2 + 1e-3 || Math.abs(r.z) > p.d / 2 + 1e-3 || Math.abs(r.z + r.d) > p.d / 2 + 1e-3)) out.push(`${r.id} leaves the building`);
    if (!p.doors.some((d) => d.a === r.id || d.b === r.id)) out.push(`${r.id} has no door`);
    const c = clearRect(p, r), min = smallest[r.key];
    if (min && (Math.min(c.w, c.d) < min[0] || c.w * c.d < min[1])) out.push(`${r.id} is only ${c.w.toFixed(2)} x ${c.d.toFixed(2)}`);
    if (isHabitable(r.key) && !p.windows.some((v) => v.room === r.id)) out.push(`${r.id} has no window`);
  }
  // Every room can be reached from the landing or the street.
  const seen = new Set<string>(), todo = p.rooms.some((r) => r.key === "lobby") ? ["lobby", "entry"].filter(by) : p.doors.filter((d) => d.b === "out").map((d) => d.a);
  while (todo.length) { const id = todo.pop()!; if (seen.has(id)) continue; seen.add(id); for (const d of p.doors) { if (d.a === id && d.b !== "out") todo.push(d.b); if (d.b === id) todo.push(d.a); } if (id === "lobby") for (const d of p.doors) if (d.b === "out") todo.push(d.a); }
  for (const r of p.rooms) if (!seen.has(r.id)) out.push(`${r.id} cannot be reached`);
  for (const d of p.doors) {
    const a = by(d.a), b = by(d.b);
    const e = d.b === "out" ? a && (["n", "s", "e", "w"] as const).map((s) => sideEdge(a, s)).find((q) => q.axis === d.axis && Math.abs(q.line - (q.axis === "x" ? d.z : d.x)) < 1e-3) : a && b && sharedEdge(a, b);
    const at = d.axis === "x" ? d.x : d.z;
    if (!e || at - d.w / 2 < e.from - 1e-3 || at + d.w / 2 > e.to + 1e-3) out.push(`door ${d.a}/${d.b} misses its wall`);
    if (!d.open && d.w < 0.7) out.push(`door ${d.a}/${d.b} is only ${d.w} wide`);
    for (const id of [d.a, d.b]) { const r = by(id); if (r) for (const i of p.items) if (i.room === id && overlap(box(i), doorZone(d, r))) out.push(`${i.type} blocks door ${d.a}/${d.b}`); }
  }
  for (const v of p.windows) for (const d of p.doors) if (v.axis === d.axis && Math.abs(v.axis === "x" ? v.z - d.z : v.x - d.x) < 1e-3 && Math.abs(v.axis === "x" ? v.x - d.x : v.z - d.z) < (v.w + d.w) / 2) out.push(`window of ${v.room} crosses door ${d.a}/${d.b}`);
  for (const [n, i] of p.items.entries()) {
    const r = by(i.room)!;
    if (!inside(box(i), clearRect(p, r))) out.push(`${i.type} in ${i.room} goes through a wall`);
    for (const j of p.items.slice(n + 1)) if (j.room === i.room && overlap(box(i), box(j))) out.push(`${i.type} overlaps ${j.type} in ${i.room}`);
  }
  const need: Record<string, string[]> = { bed: ["bed", "cot"], kitchen: ["counter"], bath: ["wc"], living: ["sofa"], shop: ["shelf", "shopcounter"], office: ["deskrow"], class: ["bench"], stair: ["stairs"] };
  for (const r of p.rooms) if (need[r.key] && !p.items.some((i) => i.room === r.id && need[r.key].includes(i.type))) out.push(`${r.id} has no ${need[r.key][0]}`);
  for (const f of p.flats) for (const k of ["living", "bed", "kitchen", "bath"]) if (!p.rooms.some((r) => r.flat === f.id && r.key === k)) out.push(`flat ${f.id} has no ${k}`);
  return out;
}
