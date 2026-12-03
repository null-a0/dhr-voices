import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** One "explored" mark everywhere: a green tick badge in the top corner. */
export function Tick({ label = "Explored", className }: { label?: string; className?: string }) {
  return (
    <span
      title={label}
      className={cn(
        "absolute z-2 grid size-6 place-items-center rounded-full border-2 border-card bg-tea text-tea-foreground",
        className,
      )}
    >
      <Check className="size-3.5" strokeWidth={3} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  );
}
