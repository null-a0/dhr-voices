import { cn } from "@/lib/utils";

interface SectionProps extends React.ComponentProps<"section"> {
  tint?: boolean;
  narrow?: boolean;
}

/** A full-width band; its content shares one column with every other band. */
export function Section({ tint = false, narrow = false, className, ...props }: SectionProps) {
  return <section className={cn(narrow ? "band-narrow" : "band", tint && "bg-tint", className)} {...props} />;
}

export function SectionHeading({ title, sub, children }: { title: React.ReactNode; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 max-sm:items-start">
      <div>
        <h2 className="mb-1.5 flex items-center gap-2">{title}</h2>
        {sub && <p className="max-w-[70ch] text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
