"use client";

import NextLink from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { bookVisit } from "@/features/leads/actions";
import { LOCALE_COOKIE, type Locale } from "@/i18n/messages";
import { AppProvider } from "./app-context";
import { Header } from "./header";
import { WorldStage } from "./world-stage";

export function SiteShell({ initialLocale, children }: { initialLocale: Locale; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [locale, setLocale] = useState(initialLocale);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const value = useMemo(() => ({
    Link: NextLink, path, locale, book: bookVisit,
    navigate: (href: string) => router.push(href),
    setLocale: (l: Locale) => {
      document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
      setLocale(l);
    },
  }), [path, locale, router]);
  return (
    <AppProvider value={value}>
      <WorldStage poster="/posters/home.jpg" />
      <Header />
      {children}
    </AppProvider>
  );
}
