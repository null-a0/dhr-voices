"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Mic2, Square } from "lucide-react";
import { LANGS, LANG_CODES } from "@/config/app";
import { PLACES } from "@/data/places";
import { SectionHeading } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  type PackProgress,
  countSaved,
  packItems,
  preparePack,
} from "@/services/audio/offline-pack";
import type { LangCode } from "@/types";

const DEMO_PLACES = ["ghum", "batasia", "darjeeling"];

function toggle<T>(list: T[], item: T, on: boolean): T[] {
  return on ? [...new Set([...list, item])] : list.filter((x) => x !== item);
}

/** Makes the natural voice for the demo places ahead of time, so nothing waits on the AI or the internet on stage. */
export function StageAudioPanel() {
  const [placeIds, setPlaceIds] = useState<string[]>(DEMO_PLACES);
  const [langs, setLangs] = useState<LangCode[]>([...LANG_CODES]);
  const [archive, setArchive] = useState(true);
  const [saved, setSaved] = useState<number | null>(null);
  const [progress, setProgress] = useState<PackProgress | null>(null);
  const [running, setRunning] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const items = useMemo(
    () =>
      packItems(
        PLACES.filter((place) => placeIds.includes(place.id)),
        { langs, archive }
      ),
    [placeIds, langs, archive]
  );

  useEffect(() => {
    let live = true;
    void countSaved(items).then((count) => live && setSaved(count));
    return () => {
      live = false;
    };
  }, [items, progress?.done]);

  const run = async () => {
    abort.current = new AbortController();
    setRunning(true);
    await preparePack(items, setProgress, abort.current.signal);
    setRunning(false);
  };

  const percent = progress
    ? Math.round((progress.done / Math.max(1, progress.total)) * 100)
    : 0;
  const allSaved = saved !== null && saved === items.length && items.length > 0;

  return (
    <>
      <SectionHeading
        title="Stage-ready audio"
        sub="Makes the natural voice for your demo places now, so on stage it plays instantly from this device, even with no internet. Clips already made on another device are only downloaded (no AI cost). Run it on the phone or laptop you'll demo with."
      />
      <div className="grid gap-4">
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-bold">Places</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {PLACES.map((place) => (
              <label
                key={place.id}
                className="flex items-center gap-1.5 text-sm"
              >
                <Checkbox
                  checked={placeIds.includes(place.id)}
                  disabled={running}
                  onCheckedChange={(on) =>
                    setPlaceIds((ids) => toggle(ids, place.id, on))
                  }
                />
                {place.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <legend className="sr-only">Languages</legend>
            {LANG_CODES.map((code) => (
              <label key={code} className="flex items-center gap-1.5 text-sm">
                <Checkbox
                  checked={langs.includes(code)}
                  disabled={running}
                  onCheckedChange={(on) =>
                    setLangs((list) => toggle(list, code, on))
                  }
                />
                {LANGS[code].label}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-1.5 text-sm">
            <Checkbox
              checked={archive}
              disabled={running}
              onCheckedChange={setArchive}
            />
            Include &quot;Voices from the archive&quot; quotes
          </label>
        </div>

        <p className="text-sm">
          <b>{items.length}</b> clips selected ·{" "}
          {saved === null ? (
            "checking this device…"
          ) : allSaved ? (
            <b className="text-tea">all saved on this device ✓</b>
          ) : (
            `${saved} already saved on this device`
          )}
        </p>

        <div className="flex flex-wrap gap-2.5">
          <Button
            disabled={running || !items.length || allSaved}
            loading={running}
            onClick={run}
          >
            <Mic2 /> {allSaved ? "Stage-ready" : "Make stage-ready"}
          </Button>
          {running && (
            <Button variant="outline" onClick={() => abort.current?.abort()}>
              <Square /> Stop
            </Button>
          )}
        </div>

        {progress && (
          <div className="grid gap-1.5" aria-live="polite">
            <span className="bg-tint h-2.5 overflow-hidden rounded-full">
              <i
                className="bg-tea block h-full transition-[width]"
                style={{ width: `${percent}%` }}
              />
            </span>
            <small>
              {progress.done} / {progress.total} · {progress.message}
            </small>
            <small className="text-muted-foreground">
              Made now: {progress.counts.saved} · already saved:{" "}
              {progress.counts.ready} · stream only:{" "}
              {progress.counts["online-only"]} · not done:{" "}
              {progress.counts.failed}
            </small>
            {progress.counts["online-only"] > 0 && (
              <small className="text-muted-foreground">
                &quot;Stream only&quot; clips are shared but could not be saved
                on this device: set CORS on the storage bucket (cors.json) for
                this site&apos;s address.
              </small>
            )}
          </div>
        )}
        <p className="text-muted-foreground text-sm">
          Last backup: if the natural voice ever fails, the phone&apos;s own
          voice reads instead. Install the Hindi and Bengali phone voices
          beforehand (README, Part 3) so that backup works offline too.
        </p>
      </div>
    </>
  );
}
