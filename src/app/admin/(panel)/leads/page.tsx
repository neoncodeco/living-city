import type { Metadata } from "next";
import { requireStaffPage } from "@/auth/server";
import { Table, TableCell, TableHead } from "@/components/ui/table";
import { getLeads } from "@/db/queries";

export const metadata: Metadata = { title: "Visit requests" };

export default async function Page() {
  await requireStaffPage();
  const leads = await getLeads();
  const when = (d: Date) => d.toLocaleString("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" });
  return (
    <>
      <h1 className="text-3xl">Visit requests</h1>
      <p className="mt-1 mb-4">Newest first, up to 200. No email alert is connected yet, so check this page.</p>
      {leads.length === 0 ? <p>No requests yet.</p> : (
        <Table><thead><tr>{["Visit (Dhaka)", "Name", "Phone", "Flat", "Message", "From page", "Received"].map((h) => <TableHead key={h}>{h}</TableHead>)}</tr></thead>
          <tbody>{leads.map((l) => <tr key={l.id}><TableCell className="font-semibold whitespace-nowrap">{when(l.visitAt)}</TableCell><TableCell>{l.name}</TableCell><TableCell className="whitespace-nowrap"><a className="underline" href={`tel:${l.phone}`}>{l.phone}</a></TableCell><TableCell>{l.unitCode || "Project"}</TableCell><TableCell className="max-w-64">{l.message}</TableCell><TableCell>{l.source}</TableCell><TableCell className="whitespace-nowrap">{when(l.createdAt)}</TableCell></tr>)}</tbody></Table>
      )}
    </>
  );
}
