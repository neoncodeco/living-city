"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useApp } from "@/features/layout/app-context";
import { formatInt } from "@/lib/format";
import type { UnitStatus, UnitView } from "@/schemas/property";
import { useWorld } from "@/three/store";

export function StatusBadge({ status }: { status: UnitStatus }) {
  const { t } = useApp();
  return <Badge variant={status}>{t(status)}</Badge>;
}
export function UnitSummary({ unit }: { unit: UnitView }) {
  const { t, locale } = useApp();
  return <>{formatInt(unit.sizeSqft, locale)} {t("sqft")}, {t("beds", { n: formatInt(unit.beds, locale) })}, {t("baths", { n: formatInt(unit.baths, locale) })}, {t(unit.facing)}</>;
}
export function SaveButton({ code, className }: { code: string; className?: string }) {
  const { t } = useApp();
  const saved = useWorld((s) => s.shortlist.includes(code));
  const toggle = useWorld((s) => s.toggleShortlist);
  return <Button variant="outline" className={className} aria-pressed={saved} onClick={() => toggle(code)}>{t(saved ? "saved" : "save")}</Button>;
}
