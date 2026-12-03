import * as React from "react"

import { cn } from "@/lib/utils"

/** One card system: card surface, a fine edge (no shadow), 12px corners. */
const cardClasses = "rounded-lg border border-edge bg-card text-card-foreground"

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card" className={cn(cardClasses, "p-[clamp(16px,2.5vw,26px)]", className)} {...props} />
}

export { Card, cardClasses }
