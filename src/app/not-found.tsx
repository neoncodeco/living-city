import Link from "next/link";
import { Button } from "@/components/ui/button";
import { translate } from "@/i18n/messages";
import { getLocale } from "@/i18n/server";

export default async function NotFound() {
  const locale = await getLocale();
  return (
    <main className="on-ink grid min-h-svh content-center justify-items-center gap-4 bg-ink p-6 text-center text-white">
      <svg viewBox="0 0 320 190" className="w-full max-w-sm" aria-hidden>
        <path d="M160 70 300 128 160 186 20 128Z" fill="#ae9d83" /><path d="M160 60 300 118 160 176 20 118Z" fill="#c9c6b6" />
        <path d="M160 84 240 118 160 152 80 118Z" fill="none" stroke="#7a7868" strokeWidth="1.5" strokeDasharray="6 5" />
        <path d="M133 118V58M187 118V58" stroke="#8d6342" strokeWidth="6" /><path d="M112 22h96v44h-96z" fill="#c4472d" /><path d="M126 38h68M126 50h44" stroke="#fff" strokeWidth="5" />
      </svg>
      <h1>{translate(locale, "notFound")}</h1>
      <p>{translate(locale, "notFoundText")}</p>
      <Button asChild><Link href="/">{translate(locale, "home")}</Link></Button>
    </main>
  );
}
