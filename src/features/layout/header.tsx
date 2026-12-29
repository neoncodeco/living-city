"use client";

import { company } from "@/lib/company";
import { cn } from "@/lib/utils";
import { useWorld } from "@/three/store";
import { useApp } from "./app-context";
import { chooseLight } from "./world-stage";

/** One slim strip across the top of the sheet. */
export function Header() {
  const { Link, path, locale, setLocale, t } = useApp();
  const level = useWorld((s) => s.level), saved = useWorld((s) => s.shortlist.length);
  const items = [["/buildings", t("buildings")], ["/projects/nodirpar", t("project")], ["/compare", `${t("compare")}${saved ? ` (${saved})` : ""}`], ["/contact", t("contact")]] as const;
  const other = locale === "en" ? "bn" : "en";
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex h-(--header) items-stretch border-b border-ink bg-background text-ink">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:top-1 focus:left-2 focus:z-10 focus:bg-ink focus:px-4 focus:py-2 focus:text-white">{t("skip")}</a>
      <Link href="/" className="flex items-center px-4 text-lg font-bold whitespace-nowrap hover:bg-accent max-sm:sr-only">{locale === "bn" ? company.nameBn : company.name}</Link>
      <nav aria-label={t("menu")} className="flex min-w-0 max-sm:flex-1 sm:border-l">
        {items.map(([href, label]) => (
          <Link key={href} href={href} aria-current={path.startsWith(href) ? "page" : undefined}
            className={cn("flex items-center px-2.5 text-[15px] whitespace-nowrap max-sm:flex-1 max-sm:justify-center sm:px-4 sm:text-base", path.startsWith(href) ? "bg-ink text-white" : "hover:bg-accent")}>{label}</Link>
        ))}
      </nav>
      <div className="ml-auto flex border-l">
        <button type="button" aria-pressed={level === "light"} onClick={() => chooseLight(level !== "light")} className="cursor-pointer border-r px-4 text-base whitespace-nowrap hover:bg-accent max-lg:hidden">{level === "light" ? t("full") : t("light")}</button>
        <button type="button" lang={other} onClick={() => setLocale(other)} aria-label={other === "bn" ? "বাংলা" : "English"} className="min-w-11 cursor-pointer px-3 text-base hover:bg-accent sm:px-4"><span className="max-sm:hidden">{other === "bn" ? "বাংলা" : "English"}</span><span className="sm:hidden" aria-hidden>{other === "bn" ? "বাং" : "EN"}</span></button>
      </div>
    </header>
  );
}

export function Footer({ demo }: { demo?: boolean }) {
  const { locale, t } = useApp();
  const level = useWorld((s) => s.level);
  return (
    <footer className="solid border-t border-ink bg-background px-4 py-6 text-base sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-10 gap-y-2">
        <p className="font-bold">{locale === "bn" ? company.nameBn : company.name}</p>
        <p className="max-w-2xl">{t("impression")}{demo ? ` ${t("demo")}${locale === "bn" ? "।" : "."}` : ""}</p>
        <button type="button" className="min-h-11 cursor-pointer underline underline-offset-4 lg:hidden" onClick={() => chooseLight(level !== "light")}>{level === "light" ? t("full") : t("light")}</button>
      </div>
    </footer>
  );
}
