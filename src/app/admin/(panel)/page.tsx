import type { Metadata } from "next";
import { canSetPrice } from "@/auth/permissions";
import { requireStaffPage } from "@/auth/server";
import { Table, TableCell, TableHead } from "@/components/ui/table";
import { getAdminUnits, getRecentHistory } from "@/db/queries";
import { UnitRow } from "@/features/admin/unit-row";

export const metadata: Metadata = { title: "Units" };

export default async function Page() {
  const staff = await requireStaffPage();
  const [projects, history] = await Promise.all([getAdminUnits(), getRecentHistory()]);
  return (
    <>
      {projects.map((p) => (
        <section key={p.id} className="mb-12">
          <h1 className="text-3xl">{p.name}</h1>
          <p className="mt-1 mb-4">A saved status changes the unit list and the window light in the 3D tower. Prices are in whole taka.</p>
          <Table>
            <thead><tr>{["Flat", "Type", "Status", "Price", ""].map((h) => <TableHead key={h}>{h || <span className="sr-only">Save</span>}</TableHead>)}</tr></thead>
            <tbody>{[...p.units].reverse().map((u) => <UnitRow key={`${u.id}-${u.status}-${u.priceBdt}`} unit={u} canPrice={canSetPrice(staff.role)} />)}</tbody>
          </Table>
        </section>
      ))}
      <h2 className="mb-3">Recent changes</h2>
      {history.length === 0 ? <p>No changes yet.</p> : (
        <Table><thead><tr>{["Flat", "Field", "From", "To", "By", "When (Dhaka)"].map((h) => <TableHead key={h}>{h}</TableHead>)}</tr></thead>
          <tbody>{history.map((h) => <tr key={h.id}><TableCell>{h.code}</TableCell><TableCell>{h.field === "price_bdt" ? "Price" : "Status"}</TableCell><TableCell>{h.oldValue ?? "Call for price"}</TableCell><TableCell>{h.newValue ?? "Call for price"}</TableCell><TableCell>{h.by ?? "Removed user"}</TableCell><TableCell className="whitespace-nowrap">{h.changedAt.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })}</TableCell></tr>)}</tbody></Table>
      )}
    </>
  );
}
