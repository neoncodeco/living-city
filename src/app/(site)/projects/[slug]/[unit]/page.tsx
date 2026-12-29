import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProject } from "@/db/queries";
import { UnitScreen } from "@/features/projects/screens";
import { formatBdt } from "@/lib/format";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string; unit: string }> };

async function load(params: Props["params"]) {
  const { slug, unit: code } = await params;
  const project = await getProject(slug);
  const unit = project?.units.find((u) => u.code === code);
  return project && unit ? { project, unit } : null;
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(params);
  if (!found) return {};
  const { project, unit } = found;
  return { title: `Flat ${unit.code}, ${project.name}`, description: `${unit.beds} bedroom flat, ${unit.sizeSqft} sqft, floor ${unit.floor}. ${formatBdt(unit.priceBdt)}.` };
}
export default async function Page({ params }: Props) {
  const found = await load(params);
  if (!found) notFound();
  return <UnitScreen project={found.project} code={found.unit.code} />;
}
