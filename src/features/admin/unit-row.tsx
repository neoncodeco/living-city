"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/field";
import { TableCell } from "@/components/ui/table";
import type { UnitView } from "@/schemas/property";
import { updateUnit } from "./actions";

export function UnitRow({ unit, canPrice }: { unit: UnitView; canPrice: boolean }) {
  const [status, setStatus] = useState<string>(unit.status);
  const [price, setPrice] = useState(unit.priceBdt?.toString() ?? "");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = status !== unit.status || price !== (unit.priceBdt?.toString() ?? "");
  const save = () => start(async () => {
    const r = await updateUnit({ unitId: unit.id, status, priceBdt: price }).catch(() => ({ ok: false as const, error: "Could not reach the server." }));
    setNote(r.ok ? { ok: true, text: "Saved" } : { ok: false, text: r.error });
  });
  return (
    <tr data-testid={`row-${unit.code}`}>
      <th scope="row" className="border-b px-3 text-left text-lg font-semibold">{unit.code}</th>
      <TableCell className="whitespace-nowrap">{unit.typeName}, {unit.sizeSqft} sqft</TableCell>
      <TableCell><NativeSelect aria-label={`Status of ${unit.code}`} className="min-w-32" value={status} onChange={(e) => { setStatus(e.target.value); setNote(null); }}><option value="available">Available</option><option value="booked">Booked</option><option value="sold">Sold</option></NativeSelect></TableCell>
      <TableCell><Input aria-label={`Price of ${unit.code} in taka`} className="min-w-36 tabular-nums disabled:opacity-70" inputMode="numeric" placeholder="Call for price" value={price} disabled={!canPrice} onChange={(e) => { setPrice(e.target.value); setNote(null); }} /></TableCell>
      <TableCell className="min-w-44"><div className="flex items-center gap-3"><Button size="sm" variant={dirty ? "default" : "secondary"} disabled={!dirty || pending} onClick={save}>{pending ? "Saving" : "Save"}</Button><span role="status" className={note?.ok === false ? "text-[15px] text-[#a5301a]" : "text-[15px]"}>{note?.text}</span></div></TableCell>
    </tr>
  );
}
