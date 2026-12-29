"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useId, useRef } from "react";
import * as THREE from "three";
import { create } from "zustand";

export type TagKind = "note" | "room" | "measure";
interface TagInfo { id: string; text: string; detail?: string; kind: TagKind; lift: number; selected: boolean; faint: boolean }
const useTags = create<{ tags: TagInfo[]; put(t: TagInfo): void; drop(id: string): void }>((set) => ({
  tags: [],
  put: (t) => set((s) => ({ tags: [...s.tags.filter((x) => x.id !== t.id), t] })),
  drop: (id) => set((s) => ({ tags: s.tags.filter((x) => x.id !== id) })),
}));
const elements = new Map<string, HTMLElement>();
const point = new THREE.Vector3();

/** A note on the model: words at the end of a thin line that starts at the thing itself. */
export function Tag({ text, detail, position, kind = "note", lift = 0, selected = false, faint = false, span }: { text: string; detail?: string; position: [number, number, number]; kind?: TagKind; lift?: number; selected?: boolean; faint?: boolean; /** Width in metres of the room the words belong to. Words that do not fit are left out. */ span?: number }) {
  const id = useId(), ref = useRef<THREE.Group>(null);
  useEffect(() => { useTags.getState().put({ id, text, detail, kind, lift, selected, faint }); return () => useTags.getState().drop(id); }, [id, text, detail, kind, lift, selected, faint]);
  useFrame(({ camera, size }) => {
    const el = elements.get(id);
    if (!el || !ref.current) return;
    ref.current.getWorldPosition(point).project(camera);
    const x = (point.x * 0.5 + 0.5) * size.width, y = (-point.y * 0.5 + 0.5) * size.height, inView = point.z < 1 && x > 4 && x < size.width - 4 && y > 4 + lift && y < size.height - 4;
    let seen = inView;
    if (span) {
      const cam = camera as THREE.PerspectiveCamera, px = (span * size.height) / (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.distanceTo(ref.current.getWorldPosition(point))), words = el.firstElementChild as HTMLElement, extra = words.children[0] as HTMLElement | undefined;
      if (el.dataset.words !== text + detail) { el.dataset.words = text + detail; delete el.dataset.full; delete el.dataset.name; words.style.width = ""; if (extra) extra.style.display = ""; }
      const full = Number(el.dataset.full ?? 0) || Number((el.dataset.full = String(words.offsetWidth))), room = Math.round(px);
      if (extra) {
        // On one line if it fits, else on two, else left to the list beside the plan
        if (!el.dataset.name) { extra.style.display = "none"; el.dataset.name = String(words.offsetWidth); }
        const mode = room > full + 2 ? "line" : room > Number(el.dataset.name) + 2 ? "wrap" : "none";
        extra.style.display = mode === "none" ? "none" : ""; extra.style.whiteSpace = mode === "wrap" ? "normal" : ""; words.style.width = mode === "wrap" ? "min-content" : "";
      }
      if (!selected && room < words.offsetWidth * 0.82) seen = false;
    }
    el.style.visibility = seen ? "visible" : "hidden";
    const half = el.offsetWidth / 2 + 4, shown = Math.min(size.width - half, Math.max(half, x));
    el.style.transform = `translate(${shown.toFixed(1)}px, ${y.toFixed(1)}px)`;
    el.style.setProperty("--lean", `${(x - shown).toFixed(1)}px`);
  });
  return <group ref={ref} position={position} />;
}
export function TagLayer({ onChange }: { onChange: () => void }) {
  const tags = useTags((s) => s.tags);
  useEffect(onChange, [tags, onChange]);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {tags.map((t) => (
        <div key={t.id} ref={(el) => { if (el) elements.set(t.id, el); else elements.delete(t.id); }} style={{ visibility: "hidden", "--lift": `${t.lift}px` } as React.CSSProperties} className="tag" data-kind={t.kind} data-selected={t.selected} data-faint={t.faint}>
          <span className="tag-words">{t.text}{t.detail && <span className="tag-detail">{t.detail}</span>}</span>{t.lift > 0 && <span className="tag-line" />}
        </div>
      ))}
    </div>
  );
}
