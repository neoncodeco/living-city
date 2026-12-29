import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1.5 rounded-[2px] px-1.5 pt-0.5 text-[15px] leading-snug font-semibold whitespace-nowrap", {
  variants: {
    variant: {
      available: "bg-[#f3cf7a] text-[#3d2a00]",
      booked: "bg-[#cfd3d0] text-[#2f3639]",
      sold: "bg-ink text-white",
      neutral: "bg-secondary text-secondary-foreground",
    },
  },
  defaultVariants: { variant: "neutral" },
});
export function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}
