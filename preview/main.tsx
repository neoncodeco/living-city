import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { createRoot } from "react-dom/client";
import { demoProject } from "@/db/demo-data";
import { AppProvider, useApp, type LinkProps } from "@/features/layout/app-context";
import { Header } from "@/features/layout/header";
import { WorldStage } from "@/features/layout/world-stage";
import { HomeScreen } from "@/features/home/home-screen";
import { BuildingScreen, BuildingsScreen } from "@/features/buildings/screens";
import { CompareScreen, ContactScreen, ProjectScreen, UnitScreen } from "@/features/projects/screens";
import { buildingById } from "@/three/city/district";
import type { Locale } from "@/i18n/messages";
import posterFile from "../public/posters/home.jpg";
import "./preview.css";

/**
 * The same screens and 3D model as the website, with sample data built in and no server.
 * Pages live in the hash as plain names: #buildings, #building-school-1, #nodirpar, #flat-7A.
 */
const base = `/projects/${demoProject.slug}`;
const toHash = (path: string) => {
  const p = path.split("#")[0];
  if (p === base) return demoProject.slug;
  if (p.startsWith(`${base}/`)) return `flat-${p.slice(base.length + 1)}`;
  if (p.startsWith("/buildings/")) return `building-${p.slice(11)}`;
  return p === "/" ? "home" : p.slice(1);
};
const toPath = (hash: string) => {
  const h = hash.replace("#", "");
  if (h === demoProject.slug) return base;
  if (h.startsWith("flat-") && demoProject.units.some((u) => u.code === h.slice(5))) return `${base}/${h.slice(5)}`;
  if (h.startsWith("building-") && buildingById(h.slice(9))) return `/buildings/${h.slice(9)}`;
  return ["buildings", "compare", "contact"].includes(h) ? `/${h}` : "/";
};

// Vite gives a data URL here, while Next.js types describe an image object.
const poster = posterFile as unknown as string;

function Link({ href, onClick, ...rest }: LinkProps) {
  const { navigate } = useApp();
  return <a href={`#${toHash(href)}`} {...rest} onClick={(e: MouseEvent) => { e.preventDefault(); onClick?.(); navigate(href); }} />;
}

function App() {
  const [path, setPath] = useState(() => toPath(location.hash));
  const [locale, setLocale] = useState<Locale>("en");
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  useEffect(() => {
    // In-page links such as "Book a visit" scroll. Only named pages change the view.
    const onHash = () => { const next = toPath(location.hash); if (`#${toHash(next)}` === location.hash) setPath(next); };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);
  const value = useMemo(() => {
    const navigate = (href: string) => {
      const [p, anchor] = href.split("#");
      try { history.pushState(null, "", `#${toHash(p)}`); } catch { /* the view still changes */ }
      setPath(p);
      requestAnimationFrame(() => { if (anchor) document.getElementById(anchor)?.scrollIntoView(); else scrollTo(0, 0); });
    };
    return { Link, navigate, path, locale, setLocale, book: null };
  }, [path, locale]);
  const code = path.startsWith(`${base}/`) ? path.slice(base.length + 1) : null;
  return (
    <AppProvider value={value}>
      <WorldStage poster={poster} />
      <Header />
      {code ? <UnitScreen key={code} project={demoProject} code={code} />
        : path === base ? <ProjectScreen project={demoProject} />
        : path === "/buildings" ? <BuildingsScreen project={demoProject} />
        : path.startsWith("/buildings/") ? <BuildingScreen key={path} project={demoProject} id={path.slice(11)} />
        : path === "/compare" ? <CompareScreen project={demoProject} />
        : path === "/contact" ? <ContactScreen project={demoProject} />
        : <HomeScreen project={demoProject} />}
    </AppProvider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
