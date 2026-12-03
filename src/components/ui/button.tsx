import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

// Brand buttons: pill shaped, bold, at least 44px tall (easy to tap on a cold platform).
// `aria-pressed` gives the one "selected" look: solid loco blue.
const buttonVariants = cva(
  "group/button inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-2 font-bold whitespace-nowrap no-underline transition-[filter,background-color,border-color] outline-none select-none hover:brightness-90 active:brightness-[.82] disabled:cursor-wait disabled:opacity-55 disabled:hover:brightness-100 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px]",
  {
    variants: {
      variant: {
        default: "border-primary bg-primary text-primary-foreground",
        sign: "border-sign bg-sign text-[#111] hover:bg-sign-hover hover:brightness-100",
        tea: "border-tea bg-tea text-tea-foreground",
        outline:
          "border-current bg-transparent text-blue-ink hover:bg-blue-ink/10 hover:brightness-100",
        light:
          "border-current bg-transparent text-white hover:bg-white/12 hover:brightness-100",
        danger:
          "border-current bg-transparent text-destructive hover:bg-destructive/10 hover:brightness-100",
        ghost:
          "border-transparent bg-tint text-foreground hover:bg-edge hover:brightness-100",
        link: "min-h-0 border-0 bg-transparent px-1 py-0 text-[13px] font-normal text-blue-ink underline hover:brightness-100",
      },
      size: {
        default: "min-h-11 px-[18px] py-2.5 text-base",
        sm: "min-h-10 px-3.5 py-[7px] text-sm",
        lg: "min-h-13 px-[22px] py-3 text-lg",
        inline: "",
        icon: "size-12 p-0 [&_svg:not([class*='size-'])]:size-[22px]",
        "icon-sm": "size-11 p-0",
        "icon-lg": "size-15 p-0 [&_svg:not([class*='size-'])]:size-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

type ButtonProps = ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** Shows a small spinner and marks the button busy. */
    loading?: boolean
  }

function Button({ className, variant = "default", size = "default", loading = false, children, ...props }: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size, className }), loading && "cursor-progress")}
      {...props}
    >
      {children}
      {loading && <Loader2 aria-hidden className="size-[13px] animate-spin" />}
    </ButtonPrimitive>
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
