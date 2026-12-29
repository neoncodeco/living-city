import type { Metadata } from "next";
import { getPublishedProjects } from "@/db/queries";
import { BuildingsScreen } from "@/features/buildings/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Buildings", description: "Every building in the model, with what each floor holds. Neighbours are invented for this demo." };

export default async function Page() {
  return <BuildingsScreen project={(await getPublishedProjects())[0] ?? null} />;
}
