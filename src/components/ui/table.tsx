import type * as React from "react";
import { cn } from "@/lib/utils";

export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return <div data-slot="table-container" className="relative w-full overflow-x-auto"><table className={cn("w-full text-left text-base", className)} {...props} /></div>;
}
export function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return <th className={cn("border-b px-3 py-2.5 text-[15px] font-semibold whitespace-nowrap", className)} {...props} />;
}
export function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("border-b px-3 py-2.5 align-middle", className)} {...props} />;
}
