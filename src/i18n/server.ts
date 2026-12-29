import "server-only";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, type Locale } from "./messages";

export async function getLocale(): Promise<Locale> {
  return (await cookies()).get(LOCALE_COOKIE)?.value === "bn" ? "bn" : "en";
}
