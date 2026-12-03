"use client"

import { Tabs as TabsPrimitive } from "@base-ui/react/tabs"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return <TabsPrimitive.Root data-slot="tabs" className={cn("flex flex-col gap-3", className)} {...props} />
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return <TabsPrimitive.List data-slot="tabs-list" className={cn("flex flex-wrap gap-1.5", className)} {...props} />
}

// Pill tabs; the active one is solid loco blue, its icon turns signboard yellow.
const tabsTriggerVariants = cva(
  "inline-flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-line bg-transparent font-bold transition-colors hover:border-blue-ink disabled:cursor-wait disabled:opacity-55 data-active:border-primary data-active:bg-primary data-active:text-primary-foreground [&_svg]:size-4 [&_svg]:text-tea data-active:[&_svg]:text-sign",
  {
    variants: {
      size: {
        default: "min-h-11 px-4 py-2",
        sm: "min-h-[38px] px-3 py-1 text-sm",
      },
    },
    defaultVariants: { size: "default" },
  }
)

function TabsTrigger({ className, size, ...props }: TabsPrimitive.Tab.Props & VariantProps<typeof tabsTriggerVariants>) {
  return <TabsPrimitive.Tab data-slot="tabs-trigger" className={cn(tabsTriggerVariants({ size }), className)} {...props} />
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return <TabsPrimitive.Panel data-slot="tabs-content" className={cn("outline-none", className)} {...props} />
}

export { Tabs, TabsList, TabsTrigger, TabsContent }
