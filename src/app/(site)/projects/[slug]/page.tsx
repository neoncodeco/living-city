import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProject } from "@/db/queries";
import { ProjectScreen } from "@/features/projects/screens";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProject((await params).slug);
  return p ? { title: p.name, description: `${p.name}, ${p.address}. ${p.units.filter((u) => u.status === "available").length} flats available.` } : {};
}
export default async function Page({ params }: Props) {
  const project = await getProject((await params).slug);
  if (!project) notFound();
  return <ProjectScreen project={project} />;
}
