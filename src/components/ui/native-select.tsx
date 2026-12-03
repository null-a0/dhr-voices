import * as React from "react"

import { cn } from "@/lib/utils"
import { fieldClasses } from "./input"

/** A plain <select>: the phone's own picker is the easiest to use on a platform. */
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="native-select" className={cn(fieldClasses, "cursor-pointer", className)} {...props} />
}

export { NativeSelect }
