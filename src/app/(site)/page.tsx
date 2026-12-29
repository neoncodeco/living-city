import { notFound } from "next/navigation";
import { getPublishedProjects } from "@/db/queries";
import { HomeScreen } from "@/features/home/home-screen";

export const dynamic = "force-dynamic"; // Unit status must be current on every visit.

export default async function Page() {
  const [project] = await getPublishedProjects();
  if (!project) notFound();
  return <HomeScreen project={project} />;
}
