import type { Metadata, Viewport } from "next";
import { getLocale } from "@/i18n/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Nodirpar Homes: a riverside building in 3D", template: "%s | Nodirpar Homes" },
  description: "A model of one Dhaka neighbourhood. Open any building floor by floor, walk through its rooms and book a visit to Nodirpar. Demo project with sample data.",
  robots: { index: false, follow: false }, // Demo content. Remove once real projects replace it.
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f1f2f0" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang={await getLocale()}><body>{children}</body></html>;
}
