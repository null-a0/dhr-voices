import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Small rounded labels: "Real voice", "Verified", "Local tradition", "Offline"…
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-bold whitespace-nowrap [&>svg]:size-3.5",
  {
    variants: {
      variant: {
        default: "bg-tint text-muted-foreground",
        sign: "bg-sign text-[#111]",
        info: "bg-info text-blue-ink",
        verified: "bg-success px-2 py-0.5 font-extrabold text-tea",
        lore: "bg-[#fff1c2] px-2 py-0.5 font-extrabold text-[#7a5a00] dark:bg-[#3a3210] dark:text-[#f5d76e]",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">({ className: cn(badgeVariants({ variant }), className) }, props),
    render,
    state: { slot: "badge", variant },
  })
}

export { Badge, badgeVariants }
