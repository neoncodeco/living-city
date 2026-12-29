import { SiteShell } from "@/features/layout/site-shell";
import { getLocale } from "@/i18n/server";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell initialLocale={await getLocale()}>{children}</SiteShell>;
}
