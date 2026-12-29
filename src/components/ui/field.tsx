import type * as React from "react";
import { cn } from "@/lib/utils";

const control = "h-11 w-full min-w-0 rounded-[2px] border border-input bg-card px-2.5 text-base text-foreground aria-invalid:border-primary aria-invalid:ring-1 aria-invalid:ring-primary";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(control, className)} {...props} />;
}
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="select" className={cn(control, "cursor-pointer pr-8", className)} {...props} />;
}
export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(control, "h-auto min-h-20 py-2.5", className)} {...props} />;
}
export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("mb-1.5 block text-[15px] font-semibold", className)} {...props} />;
}
export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  return children ? <p id={id} role="alert" className="mt-1.5 text-[15px] font-medium text-primary">{children}</p> : null;
}
