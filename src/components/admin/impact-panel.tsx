"use client";
import { LANG_CODES, ROLES } from "@/config/app";
import { SectionHeading } from "@/components/shared/section";
import { useAdminPlaces } from "@/hooks/queries/use-admin";
import { useStoriesWithStatus } from "@/hooks/queries/use-stories";
import { langName } from "@/lib/languages";
import type { Story } from "@/types";

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="border-line bg-card grid gap-0.5 rounded-lg border px-4 py-3">
      <b className="font-heading text-blue-ink text-3xl tabular-nums">
        {value}
      </b>
      <small className="text-muted-foreground">{label}</small>
    </div>
  );
}

function countBy(
  stories: Story[],
  key: (story: Story) => string
): [string, number][] {
  const counts = new Map<string, number>();
  for (const story of stories)
    counts.set(key(story), (counts.get(key(story)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <div className="border-line bg-card grid gap-1.5 rounded-lg border p-4">
      <b className="mb-1">{title}</b>
      {rows.length === 0 && (
        <small className="text-muted-foreground">Nothing yet.</small>
      )}
      {rows.map(([label, n]) => (
        <div
          key={label}
          className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-2 text-sm"
        >
          <span className="truncate">{label}</span>
          <span className="bg-tint h-2.5 overflow-hidden rounded-full">
            <i
              className="bg-tea block h-full"
              style={{ width: `${(n / max) * 100}%` }}
            />
          </span>
          <span className="text-right tabular-nums">{n}</span>
        </div>
      ))}
    </div>
  );
}

/** Heritage impact: how many real voices have been collected, from whom, and how far they reach. */
export function ImpactPanel() {
  const approved = useStoriesWithStatus("approved");
  const pending = useStoriesWithStatus("pending");
  const places = useAdminPlaces(true);

  const live = approved.data ?? [];
  const recordings = live.filter((story) => story.hasAudio).length;
  const placesCovered = new Set(live.map((story) => story.placeId)).size;
  const newPlaces = Object.values(places.data ?? {}).filter(
    (place) => place.status === "approved"
  ).length;
  const likes = live.reduce((sum, story) => sum + (story.likes ?? 0), 0);
  const translated = live.filter((story) =>
    LANG_CODES.every((code) => code === story.lang || story.translations[code])
  ).length;

  return (
    <>
      <SectionHeading
        title="Heritage impact"
        sub="Real voices preserved so far. Every approved story is kept with its original recording and shared in four languages."
      />
      {approved.isPending ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,160px),1fr))] gap-3">
            <Stat value={live.length} label="Stories preserved" />
            <Stat value={recordings} label="Real voice recordings" />
            <Stat value={placesCovered} label="Places with local voices" />
            <Stat value={newPlaces} label="New places added by locals" />
            <Stat value={translated} label="Available in all 4 languages" />
            <Stat value={likes} label="Likes from visitors" />
            <Stat
              value={pending.data?.length ?? 0}
              label="Waiting for review"
            />
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-3">
            <Bars
              title="Who is telling the stories"
              rows={countBy(live, (story) => ROLES[story.role] ?? story.role)}
            />
            <Bars
              title="Languages spoken"
              rows={countBy(live, (story) => langName(story.lang))}
            />
          </div>
        </>
      )}
    </>
  );
}
