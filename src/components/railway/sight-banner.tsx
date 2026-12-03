// The landscape banner for a Darjeeling sight: the route map's hills, shifted per place, with a line
// drawing of the place on top.
import { hash } from "@/lib/hash";
import { cn } from "@/lib/utils";
import type { Place } from "@/types";

const ART = {
  mountain: '<path d="M1 21 8.5 8l4 6.5L16 10l7 11z"/><path d="M6.6 11.3 8.5 13l1.6-1.6"/><circle cx="18" cy="5" r="2"/>',
  temple: '<path d="M3 21h18M5 21V11h14v10M2 11l10-7 10 7M10 21v-5h4v5M12 4V1"/>',
  stupa: '<path d="M3 21h18M5 21v-3h14v3M7 18a5 5 0 0 1 10 0M12 7v6M10 7h4M12 7V2"/>',
  climb: '<path d="M1 21 9 7l8 14M9 7V2l6 2-6 2M14 21l3-6 6 6"/>',
  paw: '<circle cx="6" cy="10" r="2"/><circle cx="10" cy="5.5" r="2"/><circle cx="14" cy="5.5" r="2"/><circle cx="18" cy="10" r="2"/><path d="M7.5 18c0-3.5 2-6 4.5-6s4.5 2.5 4.5 6c0 2-2 3-4.5 3s-4.5-1-4.5-3z"/>',
  tea: '<path d="M4 20C4 10 10 3 21 3c0 11-7 17-17 17zM4 20 14 10"/>',
  lamp: '<path d="M12 6v15M8 21h8M8 3h8l-1.5 3h-5zM5 12h14"/>',
  ropeway: '<path d="M1 4l22 5M8 5.6V10M5 10h6v6H5zM16 7.6V12M13 12h6v6h-6z"/>',
  flower:
    '<circle cx="12" cy="8" r="2.5"/><path d="M12 3.5v2M12 10.5v2M7.5 8h2M14.5 8h2M12 12.5V21M12 17c-3 0-5-1.6-5-4 3 0 5 1.6 5 4zM12 19c2.5 0 4.5-1.4 4.5-3.5-2.5 0-4.5 1.4-4.5 3.5z"/>',
  falls: '<path d="M3 4h18M8 4c0 6-1.5 10-1.5 15M12 4v15M16 4c0 6 1.5 10 1.5 15M2 21c2-1.5 4-1.5 5 0s3 1.5 5 0 4-1.5 5 0 3 1.5 5 0"/>',
  pin: '<path d="M12 22s-7-6.6-7-12.5a7 7 0 0 1 14 0C19 15.4 12 22 12 22z"/><circle cx="12" cy="9.5" r="2.5"/>',
} as const;

const SIGHT_ART: Record<string, keyof typeof ART> = {
  "tiger-hill": "mountain",
  "ghum-monastery": "temple",
  "peace-pagoda": "stupa",
  hmi: "climb",
  zoo: "paw",
  "happy-valley": "tea",
  chowrasta: "lamp",
  "observatory-hill": "temple",
  ropeway: "ropeway",
  "botanical-garden": "flower",
  "rock-garden": "falls",
};

/** Three ridgelines, seeded by the place id so each sight gets its own (stable) skyline. */
function ridgePaths(seed: string): string[] {
  let state = (parseInt(hash(seed), 36) % 2147483646) + 1;
  const random = (min: number, max: number) => {
    state = (state * 16807) % 2147483647;
    return min + ((state % 1000) / 1000) * (max - min);
  };
  const ridge = (base: number, amplitude: number) => {
    let d = `M0 ${base.toFixed(1)}`;
    for (let x = 0; x < 200; x += 50) {
      d += ` Q${x + 25} ${(base - random(0, amplitude)).toFixed(1)} ${x + 50} ${(base - random(-amplitude / 3, amplitude / 2)).toFixed(1)}`;
    }
    return `${d} V80 H0Z`;
  };
  return [ridge(34, 26), ridge(52, 18), ridge(66, 10)];
}

export function SightBanner({ place, big = false, className }: { place: Place; big?: boolean; className?: string }) {
  const art = ART[SIGHT_ART[place.id] ?? "pin"];
  return (
    <div className={cn("site-art", big && "big", className)} aria-hidden>
      <svg className="hills" viewBox="0 0 200 80" preserveAspectRatio="none">
        {ridgePaths(place.id).map((d, index) => (
          <path key={index} d={d} />
        ))}
      </svg>
      <span className="icon">
        <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: art }} />
      </span>
      {place.hi && !big && <span className="absolute bottom-2 left-3 z-1 text-[13px] font-semibold text-white">{place.hi}</span>}
    </div>
  );
}
