"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

export function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn("peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-[2px] border border-ink bg-card transition-colors data-[state=checked]:bg-ink", className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block h-4 w-[18px] translate-x-[3px] bg-ink transition-transform data-[state=checked]:translate-x-[21px] data-[state=checked]:bg-white" />
    </SwitchPrimitive.Root>
  );
}
