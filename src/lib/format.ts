import type { Locale } from "@/i18n/messages";

const CRORE = 10_000_000;
const LAKH = 100_000;

const trim = (n: number, digits: number) => String(Number(n.toFixed(digits)));

export function toBanglaDigits(value: string) {
  return value.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]);
}

/** Whole taka in, "৳1.25 crore" or "৳85 lakh" out. */
export function formatBdt(taka: number | null, locale: Locale = "en"): string {
  if (taka === null) return locale === "bn" ? "দামের জন্য কল করুন" : "Call for price";
  let text: string;
  if (taka >= CRORE) text = `${trim(taka / CRORE, 2)} ${locale === "bn" ? "কোটি" : "crore"}`;
  else if (taka >= LAKH) text = `${trim(taka / LAKH, 2)} ${locale === "bn" ? "লাখ" : "lakh"}`;
  else text = formatInt(taka, "en");
  return `৳${locale === "bn" ? toBanglaDigits(text) : text}`;
}

/** South Asian grouping: 1,25,00,000. */
export function formatInt(n: number, locale: Locale = "en"): string {
  const text = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
  return locale === "bn" ? toBanglaDigits(text) : text;
}

export function pricePerSqft(taka: number | null, sqft: number): number | null {
  return taka === null || sqft <= 0 ? null : Math.round(taka / sqft);
}
