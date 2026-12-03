"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CloudDownload, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/hooks/use-stores";
import { langName } from "@/lib/languages";
import {
  type PackProgress,
  countSaved,
  packItems,
  preparePack,
} from "@/services/audio/offline-pack";
import type { LangCode, Place } from "@/types";

/** "Save for offline": this place's story (and archive quotes) as natural audio on the device, for the hills with no signal. */
export function SaveOffline({ place }: { place: Place }) {
  const { listenLang } = usePreferences();
  const langs: LangCode[] = useMemo(
    () => (listenLang === "en" ? ["en"] : ["en", listenLang]),
    [listenLang]
  );
  const items = useMemo(() => packItems([place], { langs }), [place, langs]);
  const [saved, setSaved] = useState<number | null>(null);
  const [progress, setProgress] = useState<PackProgress | null>(null);
  const [running, setRunning] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    let live = true;
    void countSaved(items).then((count) => live && setSaved(count));
    return () => {
      live = false;
      mounted.current = false;
    };
  }, [items, progress?.done]);

  const allSaved = saved !== null && saved === items.length;
  const save = async () => {
    setRunning(true);
    await preparePack(items, (next) => mounted.current && setProgress(next));
    if (mounted.current) setRunning(false);
  };

  const which = langs.map((lang) => langName(lang)).join(" and ");

  return (
    <div className="border-line bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3">
      <div className="grid gap-0.5">
        <b>
          {allSaved ? "Saved for offline" : "Going where there's no signal?"}
        </b>
        <small className="text-muted-foreground" aria-live="polite">
          {running && progress
            ? `${progress.done} / ${progress.total} · ${progress.message}`
            : allSaved
              ? `${place.name}'s story plays in ${which} with no internet on this phone.`
              : progress?.message && progress.message !== "Done."
                ? progress.message
                : `Save ${place.name}'s narration in ${which} on this phone (${items.length} clips).`}
        </small>
      </div>
      {allSaved ? (
        <span className="text-tea flex items-center gap-1 text-sm font-bold">
          <Check className="size-4" aria-hidden /> Ready offline
        </span>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={running || saved === null}
          loading={running}
          onClick={save}
        >
          <CloudDownload /> Save for offline
        </Button>
      )}
    </div>
  );
}
