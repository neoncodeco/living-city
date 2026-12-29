import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublishedProjects } from "@/db/queries";
import { CompareScreen } from "@/features/projects/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Compare flats" };

export default async function Page() {
  const [project] = await getPublishedProjects();
  if (!project) notFound();
  return <CompareScreen project={project} />;
}
