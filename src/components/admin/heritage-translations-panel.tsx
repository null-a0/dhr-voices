"use client";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { PLACES } from "@/data/places";
import { Button } from "@/components/ui/button";
import { useHeritageTranslations } from "@/hooks/queries/use-admin";
import { queryKeys } from "@/hooks/queries/keys";
import { errorMessage, sleep } from "@/lib/async";
import { aiAvailable } from "@/services/ai/client";
import { translateAll } from "@/services/ai/translate";
import { saveCheckedTranslation } from "@/services/places/heritage-translations";
import { toast } from "@/services/toast";
import type { LangCode } from "@/types";

const TARGET_LANGS: LangCode[] = ["hi", "ne", "bn"];
/** Stays under the free-tier rate limits. */
const PAUSE_BETWEEN_PLACES_MS = 7000;

/** Prepares Hindi, Nepali and Bengali versions of every heritage story, once, for every visitor. */
export function HeritageTranslationsPanel() {
  const queryClient = useQueryClient();
  const { data: translations } = useHeritageTranslations(true);
  const [progress, setProgress] = useState("");
  const [running, setRunning] = useState(false);

  const needed = PLACES.length * TARGET_LANGS.length;
  const ready = PLACES.reduce((count, place) => count + TARGET_LANGS.filter((lang) => translations?.[place.id]?.[lang]).length, 0);

  const prepareMissing = async () => {
    if (!aiAvailable()) return toast("AI is not available (demo mode or offline).");
    setRunning(true);
    for (const place of PLACES) {
      if (TARGET_LANGS.every((lang) => translations?.[place.id]?.[lang])) continue;
      setProgress(`Translating ${place.name}…`);
      try {
        const all = await translateAll(place.story, "en");
        for (const lang of TARGET_LANGS) {
          const text = all[lang];
          if (text) await saveCheckedTranslation(place.id, lang, text);
        }
      } catch (error) {
        toast(`${place.name}: ${errorMessage(error)}. Waiting, then continuing…`);
      }
      await sleep(PAUSE_BETWEEN_PLACES_MS);
    }
    await queryClient.invalidateQueries({ queryKey: queryKeys.heritageTranslations });
    setProgress("");
    setRunning(false);
    toast("Heritage translations done.");
  };

  const download = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(translations ?? {}, null, 1)], { type: "application/json" }));
    link.download = "heritage-translations.json";
    link.click();
    toast("Put this file in public/data/ and deploy again for full offline support.");
  };

  return (
    <>
      <h2 className="mb-1.5">Heritage story translations</h2>
      <p className="mb-[18px] max-w-[70ch] text-muted-foreground">
        Prepare Hindi, Nepali and Bengali versions of all {PLACES.length} heritage stories once. After that they play for
        every visitor, even offline. Takes a few minutes on the free AI tier.
      </p>
      <p className="my-2 text-sm text-muted-foreground" aria-live="polite">
        {progress || (translations ? `${ready} of ${needed} translations ready.` : "")}
      </p>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button disabled={running} loading={running} onClick={prepareMissing}>
          <Sparkles /> Prepare missing translations
        </Button>
        <Button variant="outline" disabled={!translations} onClick={download}>
          Download JSON (for offline bundle)
        </Button>
      </div>
    </>
  );
}
