"use client";

import type { Locale } from "@/i18n/messages";
import { roomName } from "@/i18n/rooms";
import { toBanglaDigits } from "@/lib/format";
import { cn } from "@/lib/utils";
import { extractFlat } from "@/three/plan/extract";
import { box, centre, clearRect, feet, roomSize, wallsOf } from "@/three/plan/geometry";
import type { FloorPlan, Item, RoomKey } from "@/three/plan/types";

const wet: RoomKey[] = ["bath", "toilet", "kitchen", "ablution", "pantry"], shared: RoomKey[] = ["lobby", "stair", "duct", "hall", "corridor"];
const tint = (k: RoomKey) => (wet.includes(k) ? "#dbe5e6" : k === "veranda" ? "#ecdcd4" : shared.includes(k) ? "#e6e8e5" : "#fafaf9");

function Thing({ i }: { i: Item }) {
  const r = box(i), line = { fill: "none", stroke: "#8b9391", strokeWidth: 0.035 };
  if (i.type === "plant" || i.type === "column") return i.type === "column" ? <rect x={r.x} y={r.z} width={r.w} height={r.d} fill="#1d2326" /> : <circle cx={i.x} cy={i.z} r={r.w / 2} {...line} />;
  const head = { 0: [r.x, r.z, r.w, 0.4], 2: [r.x, r.z + r.d - 0.4, r.w, 0.4], 1: [r.x, r.z, 0.4, r.d], 3: [r.x + r.w - 0.4, r.z, 0.4, r.d] }[i.face];
  return <g {...line}><rect x={r.x} y={r.z} width={r.w} height={r.d} rx={i.type === "wc" || i.type === "basin" ? 0.15 : 0.03} />{(i.type === "bed" || i.type === "cot") && <rect x={head[0]} y={head[1]} width={head[2]} height={head[3]} />}{i.type === "wardrobe" && <path d={`M${r.x} ${r.z}L${r.x + r.w} ${r.z + r.d}`} />}{i.type === "stairs" && Array.from({ length: 9 }, (_, k) => (r.w > r.d ? <path key={k} d={`M${r.x + (r.w * (k + 1)) / 10} ${r.z}v${r.d}`} /> : <path key={k} d={`M${r.x} ${r.z + (r.d * (k + 1)) / 10}h${r.w}`} />))}{i.type === "lift" && <path d={`M${r.x} ${r.z}L${r.x + r.w} ${r.z + r.d}M${r.x + r.w} ${r.z}L${r.x} ${r.z + r.d}`} />}</g>;
}

/** The floor plan as a drawing. It is made from the same measurements as the 3D rooms. */
export function PlanDrawing({ plan: whole, flat, selected, turn, locale, title, onRoom, onFlat, className }: { plan: FloorPlan; flat?: string | null; selected?: string | null; turn: number; locale: Locale; title: string; onRoom?: (id: string) => void; onFlat?: (id: string) => void; className?: string }) {
  const plan = flat ? extractFlat(whole, flat) : whole, bn = locale === "bn", num = (s: string) => (bn ? toBanglaDigits(s) : s);
  const minX = Math.min(...plan.rooms.map((r) => r.x)), maxX = Math.max(...plan.rooms.map((r) => r.x + r.w)), minZ = Math.min(...plan.rooms.map((r) => r.z)), maxZ = Math.max(...plan.rooms.map((r) => r.z + r.d));
  const wide = maxX - minX, midZ = (minZ + maxZ) / 2, showNames = Boolean(flat) || plan.flats.length < 2;
  // Letters keep one size, readable when the sheet is as narrow as a phone
  const size = Math.max(0.3, wide * 0.04), pad = size * 2.4;
  const words = showNames ? plan.rooms.filter((r) => r.key !== "duct" && r.key !== "stair" && Math.max(r.w, r.d) > 1.1).map((r) => {
    // Sizes come from the whole floor, so they match the room list exactly
    const c = clearRect(plan, r), [x, z] = centre(c), name = roomName(r, locale), text = num(roomSize(whole, whole.rooms.find((q) => q.id === r.id)!).text.replace(" x ", " × ")), long = (n: number) => n * size * (bn ? 0.6 : 0.52);
    const two = long(Math.max(name.length, text.length)), one = long(name.length + text.length + 1);
    const way = two < c.w && size * 2.1 < c.d ? "two" : one < c.w && size * 1.1 < c.d ? "one" : two < c.d && size * 2.1 < c.w ? "up" : "out";
    return { r, x, z, name, text, way, w: two, at: x, row: 0 };
  }) : [];
  // Rooms too small for their words get them outside, at the end of a thin line
  const rows = { top: 0, foot: 0 };
  for (const side of ["top", "foot"] as const) {
    const out = words.filter((q) => q.way === "out" && (side === "top") === q.z < midZ).sort((a, b) => a.x - b.x), n = Math.ceil(out.reduce((t, q) => t + q.w + size, 0) / wide);
    rows[side] = n;
    out.forEach((q, i) => { q.row = i % n; });
    for (let k = 0; k < n; k++) {
      const line = out.filter((q) => q.row === k); let edge = minX - pad * 0.5;
      for (const q of line) { q.at = Math.max(edge + q.w / 2, q.x); edge = q.at + q.w / 2 + size * 0.8; }
      let limit = maxX + pad * 0.6; for (const q of [...line].reverse()) { q.at = Math.min(q.at, limit - q.w / 2); limit = q.at - q.w / 2 - size * 0.8; }
    }
  }
  const above = rows.top * size * 2.5, below = rows.foot * size * 2.5, foot = maxZ + pad * 1.1;
  return (
    <svg viewBox={`${minX - pad} ${minZ - pad * 0.35 - above} ${wide + pad * 1.65} ${maxZ - minZ + pad * 1.45 + above + below}`} role="img" aria-label={title} className={cn("block w-full", className)} fontFamily="inherit" data-plan>
      {plan.rooms.map((r) => <rect key={r.id} x={r.x} y={r.z} width={r.w} height={r.d} fill={r.id === selected ? "#e9b8b1" : tint(r.key)} stroke={r.key === "veranda" ? "#1d2326" : "none"} strokeWidth={0.06} onClick={() => (flat || !r.flat ? onRoom?.(r.id) : onFlat?.(r.flat))} className={onRoom || onFlat ? "cursor-pointer" : undefined} />)}
      <g pointerEvents="none">
        {plan.items.map((i, k) => <Thing key={k} i={i} />)}
        {wallsOf(plan).map(({ wall, openings }, k) => {
          const at = (a: number, b: number, t: number, off = 0) => (wall.axis === "x" ? { x: a, y: wall.line - t / 2 + off, width: b - a, height: t } : { x: wall.line - t / 2 + off, y: a, width: t, height: b - a });
          const solid: [number, number][] = []; let from = wall.from;
          for (const o of openings) { if (o.from > from) solid.push([from, o.from]); from = Math.max(from, o.to); } if (wall.to > from) solid.push([from, wall.to]);
          return <g key={k}>{solid.map(([a, b], j) => <rect key={j} {...at(a - (a === wall.from ? wall.t / 2 : 0), b + (b === wall.to ? wall.t / 2 : 0), wall.t)} fill="#1d2326" />)}{openings.filter((o) => o.win).map((o, j) => <g key={j} fill="#fff" stroke="#1d2326" strokeWidth={0.03}><rect {...at(o.from, o.to, wall.t)} /><rect {...at(o.from, o.to, 0.001)} /></g>)}</g>;
        })}
        {plan.doors.filter((d) => !d.open && !d.shutter).map((d, k) => {
          const room = plan.rooms.find((r) => r.id === d.into); if (!room) return null;
          const h = d.axis === "x" ? [d.x + (d.hinge * d.w) / 2, d.z] : [d.x, d.z + (d.hinge * d.w) / 2], e = d.axis === "x" ? [d.x - (d.hinge * d.w) / 2, d.z] : [d.x, d.z - (d.hinge * d.w) / 2];
          const s = d.axis === "x" ? Math.sign(room.z + room.d / 2 - d.z) : Math.sign(room.x + room.w / 2 - d.x), tip = d.axis === "x" ? [h[0], h[1] + s * d.w] : [h[0] + s * d.w, h[1]];
          const sweep = (tip[0] - h[0]) * (e[1] - h[1]) - (tip[1] - h[1]) * (e[0] - h[0]) > 0 ? 1 : 0;
          return <path key={k} d={`M${h[0]} ${h[1]}L${tip[0]} ${tip[1]}A${d.w} ${d.w} 0 0 ${sweep} ${e[0]} ${e[1]}`} fill="none" stroke="#1d2326" strokeWidth={0.035} />;
        })}
        {showNames ? words.map(({ r, x, z, name, text, way, at, row }) => {
          const back = r.id === selected ? "#e9b8b1" : tint(r.key), ink = { fill: "#1d2326", fontSize: size, textAnchor: "middle" as const };
          if (way === "out") { const y = z < midZ ? minZ - pad * 0.3 - (rows.top - 1 - row) * size * 2.5 - size * 0.35 : foot + row * size * 2.5 + size * 1.9, tip = z < midZ ? y + size * 0.2 : y - size * 1.95; return <g key={r.id} data-callout><path d={`M${x} ${z}L${at} ${tip}`} stroke="#1d2326" strokeWidth={0.04} /><circle cx={x} cy={z} r={size * 0.13} fill="#1d2326" /><text x={at} y={y - size} {...ink} fontWeight={650}>{name}</text><text x={at} y={y} {...ink}>{text}</text></g>; }
          return <g key={r.id} transform={`translate(${x} ${z})${way === "up" ? " rotate(-90)" : ""}`} {...ink} stroke={back} strokeWidth={size * 0.3} paintOrder="stroke" strokeLinejoin="round">{way === "one" ? <text y={size * 0.34}><tspan fontWeight={650}>{name}</tspan> {text}</text> : <><text y={-size * 0.14} fontWeight={650}>{name}</text><text y={size * 0.92}>{text}</text></>}</g>;
        }) : plan.flats.map((q) => { const [x, z] = centre(q.gross); return <text key={q.id} x={x} y={z} textAnchor="middle" dominantBaseline="middle" fontSize={size * 2} fontWeight={700} fill="#a8271c" stroke="#fafaf9" strokeWidth={0.35} paintOrder="stroke">{q.name}</text>; })}
        {/* Overall lengths, with ticks as on a drawing */}
        <g stroke="#a8271c" strokeWidth={0.045} fill="none"><path d={`M${minX} ${maxZ + pad * 0.5}H${maxX}M${minX - pad * 0.45} ${minZ}V${maxZ}`} />{[minX, maxX].map((x) => <path key={x} d={`M${x - 0.18} ${maxZ + pad * 0.5 + 0.18}l.36 -.36`} />)}{[minZ, maxZ].map((z) => <path key={z} d={`M${minX - pad * 0.45 - 0.18} ${z + 0.18}l.36 -.36`} />)}</g>
        <g fill="#a8271c" fontSize={size * 0.95} textAnchor="middle" stroke="#f1f2f0" strokeWidth={size * 0.5} paintOrder="stroke"><text x={(minX + maxX) / 2} y={maxZ + pad * 0.5 + size * 0.33}>{num(feet(wide))}</text><text transform={`translate(${minX - pad * 0.45 + size * 0.33} ${(minZ + maxZ) / 2}) rotate(-90)`}>{num(feet(maxZ - minZ))}</text></g>
        <g transform={`translate(${maxX - size * 0.4} ${maxZ + pad * 0.55}) rotate(${turn * 90})`} stroke="#1d2326" fill="#1d2326"><path d={`M0 ${size * 0.8}V${-size * 0.8}`} strokeWidth={0.05} /><path d={`M0 ${-size}l${size * 0.3} ${size * 0.7}h${-size * 0.6}z`} stroke="none" /></g>
        <text x={maxX - size * 1.6} y={maxZ + pad * 0.55 + size * 0.35} fontSize={size * 0.9} textAnchor="end" fill="#1d2326" stroke="#f1f2f0" strokeWidth={0.25} paintOrder="stroke">{bn ? "উত্তর" : "North"}</text>
      </g>
    </svg>
  );
}
