"use client";
import { AUDIENCES, LENGTHS, NARRATORS, STYLES } from "@/config/app";
import { cn } from "@/lib/utils";
import type { AiOpts } from "@/types";

interface ChipGroupProps<K extends keyof AiOpts> {
  label: string;
  name: K;
  options: Record<AiOpts[K], { label: string }>;
  value: AiOpts[K];
  onChange: (key: K, value: AiOpts[K]) => void;
}

function ChipGroup<K extends keyof AiOpts>({ label, name, options, value, onChange }: ChipGroupProps<K>) {
  return (
    <div className="grid grid-cols-[90px_minmax(0,1fr)] items-center gap-2 max-[860px]:grid-cols-1 max-[860px]:gap-0">
      <span className="text-sm font-bold">{label}</span>
      <div role="radiogroup" aria-label={label} className="my-1 flex flex-wrap gap-2">
        {(Object.entries(options) as [AiOpts[K], { label: string }][]).map(([key, option]) => (
          <label key={key} className="relative">
            <input
              type="radio"
              name={name}
              value={key}
              checked={key === value}
              onChange={() => onChange(name, key)}
              className="peer absolute inset-0 m-0 size-px opacity-0"
            />
            <span
              className={cn(
                "inline-flex min-h-10 cursor-pointer items-center rounded-full border border-line bg-card px-3.5 py-1.5 text-sm transition-colors hover:border-blue-ink",
                "peer-checked:border-primary peer-checked:bg-primary peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--focus)",
              )}
            >
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function AiOptions({ value, onChange }: { value: AiOpts; onChange: <K extends keyof AiOpts>(key: K, value: AiOpts[K]) => void }) {
  return (
    <>
      <ChipGroup label="Style" name="style" options={STYLES} value={value.style} onChange={onChange} />
      <ChipGroup label="Narrator" name="narrator" options={NARRATORS} value={value.narrator} onChange={onChange} />
      <ChipGroup label="Length" name="length" options={LENGTHS} value={value.length} onChange={onChange} />
      <ChipGroup label="For" name="audience" options={AUDIENCES} value={value.audience} onChange={onChange} />
    </>
  );
}
