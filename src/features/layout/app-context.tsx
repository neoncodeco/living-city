"use client";

import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import { translate, type Locale, type MessageKey } from "@/i18n/messages";
import type { BookingInput, BookingResult } from "@/schemas/booking";

export interface LinkProps { href: string; className?: string; children: ReactNode; "aria-current"?: "page"; onClick?: () => void }
interface AppContextValue {
  Link: ComponentType<LinkProps>;
  navigate: (href: string) => void;
  path: string;
  locale: Locale;
  setLocale: (l: Locale) => void;
  /** Null in the standalone preview, where nothing may be sent. */
  book: ((input: BookingInput) => Promise<BookingResult>) | null;
}
const AppContext = createContext<AppContextValue | null>(null);
export const AppProvider = AppContext.Provider;

export function useApp() {
  const v = useContext(AppContext);
  if (!v) throw new Error("useApp needs an AppProvider above it");
  return { ...v, t: (key: MessageKey, vars?: Record<string, string | number>) => translate(v.locale, key, vars) };
}
