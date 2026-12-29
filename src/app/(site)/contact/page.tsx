import type { Metadata } from "next";
import { getPublishedProjects } from "@/db/queries";
import { ContactScreen } from "@/features/projects/screens";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Contact" };

export default async function Page() {
  return <ContactScreen project={(await getPublishedProjects())[0] ?? null} />;
}
