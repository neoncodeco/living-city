"use client";

import type { Locale } from "@/i18n/messages";
import { formatInt } from "@/lib/format";
import { useWorld } from "../store";
import { Tag } from "../world/tags";

/** Notes written on the model during the tour, each tied to one real thing in it. */
export function Notes({ locale }: { locale: Locale }) {
  const stop = useWorld((s) => (s.view === "tour" ? Math.round(s.tour) : -1)), still = useWorld((s) => s.view === "tour" && Math.abs(s.tour - Math.round(s.tour)) < 0.2), project = useWorld((s) => s.project);
  if (stop < 0 || !still) return null;
  const bn = locale === "bn", n = (v: number) => formatInt(v, locale), free = project?.units.filter((u) => u.status === "available").length ?? 0;
  if (stop === 0) return <><Tag position={[0, 38.2, 0]} lift={16} text={bn ? "নদীরপাড়" : "Nodirpar"} detail={bn ? `${n(free)}টি ফ্ল্যাট খালি` : `${free} flats available`} /><Tag position={[-8, 1.5, 56]} lift={52} text={bn ? "ঘাট" : "River steps"} /></>;
  if (stop === 1) return <Tag position={[58, 8.6, -39]} lift={44} text={bn ? "স্টেশন রোডের দোকান" : "Shops on Station Road"} />;
  if (stop === 2) return <><Tag position={[-6.5, 31, 11.8]} lift={60} text={bn ? "আলো জ্বলা জানালা: খালি" : "Lit window: available"} /><Tag position={[9, 8.4, 11.2]} lift={54} text={bn ? "অন্ধকার জানালা: বিক্রি হয়েছে" : "Dark window: sold"} /></>;
  return null;
}
