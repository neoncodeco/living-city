"use client";

import { useState } from "react";
import { Input, Label } from "@/components/ui/field";
import { Slider } from "@/components/ui/slider";
import { useApp } from "@/features/layout/app-context";
import { formatBdt, formatInt } from "@/lib/format";
import { monthlyInstalment } from "@/lib/loan";

/** Starting rate is only a sample figure for the visitor to replace. */
export function LoanCalculator({ priceBdt }: { priceBdt: number | null }) {
  const { t, locale } = useApp();
  const [deposit, setDeposit] = useState(30);
  const [years, setYears] = useState(15);
  const [rate, setRate] = useState("12");
  const pct = Math.min(40, Math.max(0, Number(rate) || 0));
  return (
    <div>
      <h2>{t("loan")}</h2>
      {priceBdt === null ? <p className="mt-2">{t("noPrice")}</p> : (
        <>
          <p className="mt-2" role="status"><span className="text-3xl font-semibold tabular-nums">৳{formatInt(monthlyInstalment(priceBdt * (1 - deposit / 100), pct, years), locale)}</span> {t("perMonth")}</p>
          <div className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div><p className="flex justify-between text-[15px] font-semibold"><span>{t("deposit")}</span><span className="tabular-nums">{formatInt(deposit, locale)}%, {formatBdt(Math.round((priceBdt * deposit) / 100), locale)}</span></p>
              <Slider aria-label={t("deposit")} aria-valuetext={`${deposit}%`} min={10} max={80} step={5} value={[deposit]} onValueChange={([v]) => setDeposit(v)} /></div>
            <div><p className="flex justify-between text-[15px] font-semibold"><span>{t("years")}</span><span className="tabular-nums">{formatInt(years, locale)}</span></p>
              <Slider aria-label={t("years")} min={5} max={25} step={1} value={[years]} onValueChange={([v]) => setYears(v)} /></div>
            <div><Label htmlFor="loan-rate">{t("rate")} (%)</Label><Input id="loan-rate" type="number" min={0} max={40} step={0.25} inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></div>
          </div>
        </>
      )}
      <p className="mt-4 text-[15px] text-muted-foreground">{t("estimate")}</p>
    </div>
  );
}
