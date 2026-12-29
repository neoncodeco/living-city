"use client";

import { Label, NativeSelect } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useApp } from "@/features/layout/app-context";
import { formatBdt, formatInt } from "@/lib/format";
import { useWorld } from "@/three/store";

export const budgets = [12_000_000, 13_500_000, 15_000_000, 17_500_000];

export function UnitFiltersPanel() {
  const { t, locale } = useApp(), { filters, setFilters } = useWorld();
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      <div>
        <Label htmlFor="filter-beds">{t("bedrooms")}</Label>
        <NativeSelect id="filter-beds" value={filters.beds} onChange={(e) => setFilters({ beds: Number(e.target.value) })}><option value={0}>{t("anyBeds")}</option>{[2, 3].map((n) => <option key={n} value={n}>{t("bedsPlus", { n: formatInt(n, locale) })}</option>)}</NativeSelect>
      </div>
      <div>
        <Label htmlFor="filter-budget">{t("budget")}</Label>
        <NativeSelect id="filter-budget" value={filters.maxPrice ?? ""} onChange={(e) => setFilters({ maxPrice: e.target.value ? Number(e.target.value) : null })}><option value="">{t("anyPrice")}</option>{budgets.map((n) => <option key={n} value={n}>{t("upTo", { price: formatBdt(n, locale) })}</option>)}</NativeSelect>
      </div>
      <div>
        <Label htmlFor="filter-facing">{t("facing")}</Label>
        <NativeSelect id="filter-facing" value={filters.facing} onChange={(e) => setFilters({ facing: e.target.value as "any" | "south" | "north" })}><option value="any">{t("anySide")}</option><option value="south">{t("south")}</option><option value="north">{t("north")}</option></NativeSelect>
      </div>
      <label className="flex h-11 cursor-pointer items-center gap-2.5 self-end"><Switch checked={filters.status === "available"} onCheckedChange={(on) => setFilters({ status: on ? "available" : "any" })} />{t("availableOnly")}</label>
    </div>
  );
}
