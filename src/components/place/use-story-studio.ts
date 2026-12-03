"use client";
// State and actions of the story studio on a place page: the heritage story or an AI story, in the
// listening language, with its natural voice. Order everywhere: device → shared online → Gemini.
import { useCallback, useEffect, useRef, useState } from "react";
import { NARRATORS, NATURAL_VOICE } from "@/config/app";
import { usePreferences } from "@/hooks/use-stores";
import { langName } from "@/lib/languages";
import { splitSentences } from "@/lib/text";
import { aiAvailable } from "@/services/ai/client";
import { aiErrorKind, voiceFailReason } from "@/services/ai/errors";
import { naturalVoiceAvailable } from "@/services/ai/speech";
import { continueStory, generateStory } from "@/services/ai/stories";
import { naturalVoiceFor } from "@/services/audio/natural-voice";
import { hasPhoneVoice, phoneVoiceSupported } from "@/services/audio/phone-voice";
import { player } from "@/services/audio/player";
import { type Badge, markListened } from "@/services/journey";
import { type ResolvedText, heritageTextIn } from "@/services/places/heritage-translations";
import { setAiOptions, wantsNaturalVoice } from "@/services/preferences";
import { aiStoryKey } from "@/services/shared-cache/ai-stories";
import {
  aiStoryLikeTarget,
  aiStoryTextIn,
  baseText,
  deviceAiStory,
  findSharedAiStory,
  saveNewAiStory,
} from "@/services/stories/ai-story-texts";
import {
  type Narration,
  type StoryMode,
  narrationTrack,
  narrationTrackKey,
  narrationVoiceJob,
  narrationVoiceSaved,
  narratorVoice,
} from "@/services/stories/narration";
import { toast } from "@/services/toast";
import type { AiOpts, AiStoryText, LangCode, Place } from "@/types";
import { usePrep } from "./use-prep";

export type StudioPhase = "loading" | "searching" | "choose" | "ready";
type AiSource = "device" | "cloud" | "new";

interface AiState {
  /** aiStoryKey of the options this story was made with. */
  key: string;
  story: AiStoryText | null;
  source: AiSource;
}

export const announceBadges = (badges: Badge[]) => badges.forEach((badge) => toast(`Badge earned: ${badge.name}!`));

function phoneVoiceNote(lang: LangCode, voiceMode: string): string | null {
  const usesPhone = voiceMode !== "natural" || !NATURAL_VOICE || !naturalVoiceAvailable();
  if (!usesPhone || !phoneVoiceSupported() || hasPhoneVoice(lang)) return null;
  return lang === "ne"
    ? "No Nepali phone voice on this device: a Hindi voice will read it."
    : `No ${langName(lang)} phone voice installed: install it in your phone's text-to-speech settings.`;
}

const wordCount = (text: string) => text.trim().split(/\s+/).length;

function aiFailureMessage(error: unknown) {
  const kind = aiErrorKind(error);
  if (kind === "limit") return "The free AI limit is used up for now. Try again in a minute: the heritage story is always available.";
  if (kind === "appcheck") return "The AI refused this request: the site's security check (App Check) failed. See Admin → Voice & AI check.";
  return "The AI could not write the story right now. Try again in a minute: the heritage story is always available.";
}

export function useStoryStudio(place: Place) {
  const { listenLang: lang, aiOptions, voiceMode } = usePreferences();
  const prep = usePrep();
  const [mode, setMode] = useState<StoryMode>("heritage");
  const [phase, setPhase] = useState<StudioPhase>("loading");
  const [current, setCurrentState] = useState<ResolvedText | null>(null);
  const [status, setStatus] = useState("");
  const [ai, setAiState] = useState<AiState | null>(null);
  const [writing, setWriting] = useState<"new" | "continue" | null>(null);
  const [streamText, setStreamText] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  // Latest values for async work started by an earlier render.
  const currentRef = useRef<ResolvedText | null>(null);
  const aiRef = useRef<AiState | null>(null);
  const startAt = useRef(0);
  const previousLang = useRef(lang);
  const mounted = useRef(true);

  const optionsKey = aiStoryKey(place.id, aiOptions);
  const narration: Narration = { place, mode, options: aiOptions };
  const trackKey = current ? narrationTrackKey(narration, current) : null;

  const setCurrent = (text: ResolvedText | null) => {
    currentRef.current = text;
    setCurrentState(text);
  };
  const setAi = (state: AiState) => {
    aiRef.current = state;
    setAiState(state);
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const buildTrack = useCallback(
    (text: ResolvedText) =>
      narrationTrack({ place, mode, options: aiOptions }, text, {
        aiStory: aiRef.current?.story,
        onPreparing: () => {
          const id = prep.start("Preparing the natural AI voice… it starts in a moment.");
          return () => prep.finish(id);
        },
      }),
    [place, mode, aiOptions, prep],
  );

  const playFrom = useCallback(
    (sentence = 0, { phoneOnly = false } = {}) => {
      const text = currentRef.current;
      if (!text) return;
      const track = buildTrack(text);
      player.play(phoneOnly ? { ...track, natural: undefined } : track, Math.max(0, sentence));
      announceBadges(markListened(place.id));
    },
    [buildTrack, place.id],
  );

  // ── load the text for the current mode, options and language ──
  useEffect(() => {
    let active = true;
    const languageChanged = previousLang.current !== lang;
    previousLang.current = lang;

    // A language switch keeps the story playing from the same point, in the new language.
    const playing = player.getState();
    const oldText = currentRef.current;
    const continueAt =
      languageChanged && oldText && playing.status === "playing" && playing.track?.key === narrationTrackKey({ place, mode, options: aiOptions }, oldText)
        ? player.position()
        : null;
    if (continueAt !== null) {
      player.pause();
      setStatus(`Switching to ${langName(lang)}…`);
    }

    const load = async (): Promise<ResolvedText | null> => {
      if (mode === "heritage") {
        let id = 0;
        const text = await heritageTextIn(place, lang, () => {
          id = prep.start(`Translating the story into ${langName(lang)}… please wait.`, { lock: true });
        });
        if (id) prep.finish(id);
        return text;
      }

      let state: AiState =
        aiRef.current?.key === optionsKey
          ? aiRef.current
          : { key: optionsKey, story: deviceAiStory(place.id, aiOptions), source: "device" };
      if (!baseText(state.story)) {
        // Not on this device: maybe another visitor already created it.
        setPhase("searching");
        const id = prep.start("Looking for this story in the shared library…", { lock: true });
        const shared = await findSharedAiStory(place.id, aiOptions);
        prep.finish(id);
        if (!active) return null;
        if (shared) state = { key: optionsKey, story: shared, source: "cloud" };
      }
      setAi(state);
      if (!state.story || !baseText(state.story)) {
        setPhase("choose");
        return null;
      }

      const id = state.story.textByLang[lang] ? 0 : prep.start(`Getting the ${langName(lang)} version… please wait.`, { lock: true });
      const result = await aiStoryTextIn(place.id, aiOptions, state.story, lang);
      if (id) prep.finish(id);
      if (!result) return null;
      setAi({ ...state, story: result.story });
      return result.resolved;
    };

    const run = async () => {
      prep.clear();
      startAt.current = 0;
      setPhase("loading");
      const text = await load();
      if (!active) return;
      setCurrent(text);
      if (!text) {
        setStatus("");
        return;
      }
      setPhase("ready");
      setStatus([text.note, phoneVoiceNote(text.lang, voiceMode)].filter(Boolean).join(" "));

      if (mode === "ai") {
        const where =
          aiRef.current?.source === "cloud"
            ? "Shared story: a visitor already created this one, so nobody waits for the AI"
            : "Saved story: it loads without generating again";
        const voiceSaved = await narrationVoiceSaved({ place, mode, options: aiOptions }, text);
        if (active) prep.ready(`${where}${voiceSaved ? ", and its voice plays instantly" : ""}.`);
      }

      if (continueAt !== null) {
        const count = splitSentences(text.text).length;
        playFrom(Math.min(count - 1, Math.round(continueAt * count)));
        toast(`Continuing in ${langName(lang)}.`);
      }
    };
    void run();
    return () => {
      active = false;
    };
    // Reload only when what is shown changes; voiceMode is read once per load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place.id, mode, optionsKey, lang, reloadToken]);

  /** After a story is written, fetch its natural voice right away so Play is instant (and cached). */
  const prepareVoice = async (text: ResolvedText, readyMessage: string) => {
    const narrationNow: Narration = { place, mode: "ai", options: aiOptions };
    if (!wantsNaturalVoice() || (await narrationVoiceSaved(narrationNow, text))) {
      prep.ready(readyMessage);
      return;
    }
    const who = narratorVoice(narrationNow).label.toLowerCase();
    const id = prep.start(`Preparing the ${who}'s voice… please wait before listening.`, { lock: true, skippable: true });
    try {
      const audio = await naturalVoiceFor(narrationVoiceJob(narrationNow, text));
      prep.finish(id, audio ? readyMessage : "Ready: tap ▶ to listen (phone voice).");
    } catch (error) {
      console.warn("natural voice prepare failed", error);
      prep.finish(id, `Ready: tap ▶ to listen. The phone voice will read it, because ${voiceFailReason(error)}.`);
    }
  };

  /** Writes a new AI story, or "what happened next" for the one being shown. */
  const writeStory = async (continuing: boolean) => {
    if (!aiAvailable()) {
      toast("AI is offline right now: playing the heritage story instead.");
      setMode("heritage");
      return;
    }
    const from = currentRef.current;
    if (continuing && !from) return;
    const options = aiOptions;
    player.stop();
    setWriting(continuing ? "continue" : "new");
    setStreamText("");
    const label = continuing ? "Writing what happens next" : `The ${NARRATORS[options.narrator].label.toLowerCase()} is writing your story`;
    const id = prep.start(`${label}… please wait before listening.`, { lock: true });
    const onText = (text: string) => {
      setStreamText(text);
      prep.update(id, `${label}… ${wordCount(text)} words so far. Please wait before listening.`);
    };

    try {
      let text: string;
      let baseLang: LangCode;
      let newPart: string;
      if (continuing && from) {
        newPart = await continueStory({ place, lang: from.lang, ...options, story: from.text }, onText);
        text = `${from.text}\n\n${newPart}`;
        baseLang = from.lang;
      } else {
        text = await generateStory({ place, lang, ...options }, onText);
        newPart = text;
        baseLang = lang;
      }
      // Saved on the device and shared online: the same choices load it again for everyone.
      const story: AiStoryText = { baseLang, textByLang: { [baseLang]: text } };
      saveNewAiStory(place.id, options, story);
      if (!mounted.current) return;

      setAi({ key: aiStoryKey(place.id, options), story, source: "new" });
      const resolved = { text, lang: baseLang };
      setCurrent(resolved);
      setPhase("ready");
      setStatus("");
      // Play starts where the new part begins.
      startAt.current = continuing ? splitSentences(text).length - splitSentences(newPart).length : 0;
      await prepareVoice(
        resolved,
        continuing
          ? "Ready: tap ▶ to hear what happened next."
          : "Your story is ready and shared online, so other visitors get it instantly: tap ▶ to listen.",
      );
    } catch (error) {
      console.warn(error);
      prep.finish(id);
      if (!mounted.current) return;
      toast(aiFailureMessage(error), 6000);
      setReloadToken((token) => token + 1);
    } finally {
      if (mounted.current) {
        setWriting(null);
        setStreamText("");
      }
    }
  };

  const play = () => {
    const state = player.getState();
    if (state.track?.key === trackKey && (state.status === "playing" || state.status === "paused")) {
      player.toggle();
      return;
    }
    playFrom(startAt.current);
    startAt.current = 0;
  };

  /** Don't wait for the natural voice. */
  const playWithPhoneVoice = () => {
    prep.clear();
    playFrom(startAt.current, { phoneOnly: true });
    startAt.current = 0;
  };

  const tapSentence = (sentence: number) => {
    if (player.getState().track?.key === trackKey) player.seek(sentence);
    else playFrom(sentence);
  };

  const chooseOption = <K extends keyof AiOpts>(key: K, value: AiOpts[K]) => setAiOptions({ ...aiOptions, [key]: value });

  const aiStory = ai?.key === optionsKey ? ai.story : null;
  const likeTarget = !current ? null : mode === "ai" ? (aiStory ? aiStoryLikeTarget(place.id, aiOptions, aiStory) : null) : `heritage_${place.id}`;

  return {
    lang,
    mode,
    setMode,
    phase,
    current,
    status,
    prep,
    aiOptions,
    chooseOption,
    aiStory,
    writing,
    streamText,
    trackKey,
    likeTarget,
    play,
    replay: () => playFrom(0),
    playFrom,
    playWithPhoneVoice,
    tapSentence,
    createStory: () => writeStory(false),
    continueStory: () => writeStory(true),
  };
}

export type StoryStudio = ReturnType<typeof useStoryStudio>;
