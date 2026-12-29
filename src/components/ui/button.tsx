import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[2px] text-base font-semibold whitespace-nowrap transition-colors duration-150 disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-[#8a1d14]",
        secondary: "bg-secondary text-secondary-foreground hover:bg-[#d3d7d2]",
        outline: "border border-ink bg-transparent text-foreground hover:bg-ink hover:text-white",
        ghost: "text-current hover:bg-current/10",
        dark: "bg-ink text-white hover:bg-[#343c40]",
      },
      size: { default: "h-11 px-5", sm: "h-11 px-3.5 text-[15px]", icon: "size-11" },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className, variant, size, asChild = false, ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}
