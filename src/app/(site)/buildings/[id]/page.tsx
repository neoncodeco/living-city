import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getPublishedProjects } from "@/db/queries";
import { BuildingScreen } from "@/features/buildings/screens";
import { buildingById } from "@/three/city/district";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = buildingById((await params).id);
  return b ? { title: b.name, description: `${b.storeys} storeys on ${b.street}. Invented demo building, not for sale.` } : {};
}
export default async function Page({ params }: Props) {
  const b = buildingById((await params).id);
  if (!b) notFound();
  if (b.index === 0) redirect("/projects/nodirpar");
  return <BuildingScreen project={(await getPublishedProjects())[0] ?? null} id={b.id} />;
}
