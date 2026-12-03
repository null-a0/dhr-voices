import { Badge } from "@/components/ui/badge";
import type { Place } from "@/types";
import type { StoryMode } from "@/services/stories/narration";

const summaryClasses = "min-h-8 cursor-pointer font-bold text-blue-ink";

/** What the story is based on: verified facts, local traditions, timeline and sources. */
export function Sources({ place, mode }: { place: Place; mode: StoryMode }) {
  if (place.community) {
    return (
      <details className="border-t border-line pt-2.5">
        <summary className={summaryClasses}>About this information</summary>
        <p className="my-2 text-sm text-muted-foreground">
          This place was added by a member of the community together with their story. Our team reviewed it, but it is
          not independently verified. Know more about it? Add your story below.
        </p>
      </details>
    );
  }
  return (
    <details className="border-t border-line pt-2.5">
      <summary className={summaryClasses}>Sources &amp; verified facts</summary>
      <p className="my-2 text-sm text-muted-foreground">
        {mode === "ai"
          ? "Gemini wrote this story only from the verified facts below. Feelings, weather and sounds are imagined; facts are not."
          : "This story uses only the verified facts below."}
      </p>
      <ul className="my-1.5 grid gap-1.5">
        {place.facts.map((fact) => (
          <li key={fact}>
            <Badge variant="verified" className="mr-1.5">Verified</Badge> {fact}
          </li>
        ))}
        {place.folklore.map((tale) => (
          <li key={tale}>
            <Badge variant="lore" className="mr-1.5">Local tradition</Badge> {tale}
          </li>
        ))}
      </ul>
      {place.timeline.length > 0 && (
        <>
          <h4 className="mt-3.5 mb-1.5 text-sm font-bold">Timeline</h4>
          <ol className="my-1.5 grid gap-1.5">
            {place.timeline.map((event) => (
              <li key={`${event.year}-${event.text}`}>
                <b className="inline-block min-w-[3.4em] text-blue-ink">{event.year}</b> {event.text}
              </li>
            ))}
          </ol>
        </>
      )}
      <h4 className="mt-3.5 mb-1.5 text-sm font-bold">Sources</h4>
      <ul className="my-1.5 grid gap-1.5">
        {place.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} target="_blank" rel="noopener noreferrer">
              {source.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
