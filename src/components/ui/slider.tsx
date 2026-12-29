"use client";

import { Slider as SliderPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

export function Slider({ className, "aria-label": label, "aria-valuetext": valueText, ...props }: React.ComponentProps<typeof SliderPrimitive.Root> & { "aria-valuetext"?: string }) {
  return (
    <SliderPrimitive.Root data-slot="slider" className={cn("relative flex h-11 w-full touch-none items-center select-none", className)} {...props}>
      <SliderPrimitive.Track className="relative h-px w-full grow bg-current">
        <SliderPrimitive.Range className="absolute -top-px h-[3px] bg-current" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-label={label} aria-valuetext={valueText} className="block h-6 w-3 cursor-grab rounded-[1px] border-2 border-background bg-primary" />
    </SliderPrimitive.Root>
  );
}
