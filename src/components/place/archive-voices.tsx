"use client";
import { useState, useSyncExternalStore } from "react";
import { BookOpen, Play } from "lucide-react";
import { TrackButton } from "@/components/shared/track-button";
import { Section, SectionHeading } from "@/components/shared/section";
import { type ArchiveVoice, archiveVoicesFor } from "@/data/archive-voices";
import { usePreferences } from "@/hooks/use-stores";
import { langName } from "@/lib/languages";
import { splitSentences } from "@/lib/text";
import { aiAvailable } from "@/services/ai/client";
import { naturalVoiceFor } from "@/services/audio/natural-voice";
import { archiveTextIn, archiveVoiceJob, savedArchiveText } from "@/services/audio/offline-pack";
import { player, type SpeechTrack } from "@/services/audio/player";
import { wantsNaturalVoice } from "@/services/preferences";
import type { LangCode, Place } from "@/types";

const noSubscribe = () => () => {};

const trackKey = (voice: ArchiveVoice, lang: LangCode) =>
  `archive:${voice.id}:${lang}`;

function archiveTrack(
  voice: ArchiveVoice,
  lang: LangCode,
  text: string
): SpeechTrack {
  return {
    kind: "speech",
    key: trackKey(voice, lang),
    title: `${voice.author}, ${voice.when}`,
    subtitle:
      lang === "en"
        ? "His own words · read by AI voice"
        : `AI translation into ${langName(lang)} of his words · read by AI voice`,
    sentences: splitSentences(text),
    lang,
    rate: 0.95,
    pitch: 0.85,
    natural: wantsNaturalVoice()
      ? () => naturalVoiceFor(archiveVoiceJob(lang, text))
      : undefined,
  };
}

function ArchiveCard({ voice, lang }: { voice: ArchiveVoice; lang: LangCode }) {
  const [note, setNote] = useState("");
  // Browser-only check; the prerendered page shows no translation button.
  const canTranslate = useSyncExternalStore(
    noSubscribe,
    () => lang !== "en" && (aiAvailable() || !!savedArchiveText(voice, lang)),
    () => false,
  );

  const playIn = async (target: LangCode) => {
    setNote("");
    if (target === "en")
      return player.play(archiveTrack(voice, "en", voice.text));
    try {
      player.play(archiveTrack(voice, target, await archiveTextIn(voice, target)));
    } catch {
      setNote("Could not translate right now. Playing the original English.");
      player.play(archiveTrack(voice, "en", voice.text));
    }
  };

  return (
    <figure className="border-line bg-card grid content-start gap-2.5 rounded-lg border p-4">
      <small className="text-muted-foreground">{voice.context}</small>
      <blockquote className="border-tea border-l-4 pl-3 font-serif text-[1.05em] leading-relaxed italic">
        “{voice.text}”
      </blockquote>
      <figcaption className="text-sm">
        <b>{voice.author}</b>, {voice.when} ·{" "}
        <a href={voice.sourceUrl} target="_blank" rel="noreferrer">
          {voice.work}
        </a>
      </figcaption>
      <div className="flex flex-wrap gap-2">
        <TrackButton
          trackKey={trackKey(voice, "en")}
          size="sm"
          onClick={() => void playIn("en")}
        >
          <Play /> Listen
        </TrackButton>
        {canTranslate && (
          <TrackButton
            trackKey={trackKey(voice, lang)}
            size="sm"
            variant="outline"
            onClick={() => void playIn(lang)}
          >
            <Play /> Listen in {langName(lang)}
          </TrackButton>
        )}
      </div>
      {note && <small className="text-muted-foreground">{note}</small>}
    </figure>
  );
}

/** Real first-hand accounts of the railway from old books, word for word, with their source. */
export function ArchiveVoices({ place }: { place: Place }) {
  const { listenLang } = usePreferences();
  const voices = archiveVoicesFor(place.id);
  if (!voices.length) return null;

  return (
    <Section>
      <SectionHeading
        title={
          <>
            <BookOpen className="text-tea size-6" aria-hidden /> Voices from the
            archive
          </>
        }
        sub="Real travellers wrote about this railway more than a century ago. These are their exact words from public-domain books, read aloud by an AI voice. They are first-hand impressions, not checked facts."
      />
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,340px),1fr))] gap-3.5">
        {voices.map((voice) => (
          <ArchiveCard key={voice.id} voice={voice} lang={listenLang} />
        ))}
      </div>
    </Section>
  );
}
