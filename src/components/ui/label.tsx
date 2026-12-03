import * as React from "react"

import { cn } from "@/lib/utils"

/** A label wrapping its field, with the text above it. */
function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label data-slot="label" className={cn("grid gap-1.5 text-sm font-bold", className)} {...props} />
}

export { Label }
