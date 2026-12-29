"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useWorld } from "@/three/store";
import { SceneControls } from "./scene-controls";

/** The opening through which the model is seen. The model rests while this is scrolled away. */
export function ModelWindow({ children, className }: { children?: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => useWorld.getState().setOnScreen(e.isIntersecting));
    seen.observe(ref.current!);
    return () => { seen.disconnect(); useWorld.getState().setOnScreen(true); };
  }, []);
  return <div ref={ref} className={className} data-model-window>{children}</div>;
}

/** Model on the left, a full-height sheet of text on the right. On phones the sheet follows below the model. */
export function StageLayout({ children, below, picture }: { children: ReactNode; below?: ReactNode; /** Shown instead of the model in the light version. */ picture?: ReactNode }) {
  const light = useWorld((s) => s.level === "light");
  return (
    <main id="content" className="over-model">
      <div className="grid pt-(--header) lg:h-svh lg:min-h-[560px] lg:grid-cols-[minmax(0,1fr)_var(--sheet)]">
        <ModelWindow className={cn("flex flex-col justify-end lg:min-h-0", light ? "max-lg:min-h-0" : "max-lg:h-[62svh]")}>{light ? <div className="solid h-full overflow-auto bg-background p-4 lg:p-8">{picture}</div> : <SceneControls />}</ModelWindow>
        <section className="solid border-ink bg-background px-4 py-5 max-lg:border-t lg:overflow-y-auto lg:border-l lg:px-5" data-sheet>{children}</section>
      </div>
      {below}
    </main>
  );
}
export function Band({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cn("solid border-t border-ink bg-background px-4 py-10 sm:px-8 lg:py-14", className)}><div className="mx-auto max-w-6xl">{children}</div></section>;
}
