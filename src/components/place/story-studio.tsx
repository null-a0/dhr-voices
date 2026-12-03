"use client";
import { Bookmark, CornerDownRight, Download, Heart, Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import { DEMO_MODE, NARRATORS, NATURAL_VOICE, STYLES } from "@/config/app";
import { ProgressBar } from "@/components/layout/player-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTargetLikes, useToggleTargetLike } from "@/hooks/queries/use-likes";
import { useAuth, useOnline, usePlayer, usePreferences } from "@/hooks/use-stores";
import { errorMessage } from "@/lib/async";
import { hash } from "@/lib/hash";
import { listeningTime } from "@/lib/text";
import { player } from "@/services/audio/player";
import { toggleSaved } from "@/services/journey";
import { setVoiceMode, type VoiceMode } from "@/services/preferences";
import { toast } from "@/services/toast";
import type { StoryMode } from "@/services/stories/narration";
import type { Place } from "@/types";
import { AiOptions } from "./ai-options";
import { PrepIndicator } from "./prep-indicator";
import { Sources } from "./sources";
import { Transcript } from "./transcript";
import type { StoryStudio as Studio } from "./use-story-studio";

const SPEEDS = [0.75, 1, 1.25, 1.5];
const miniSelect = "min-h-10 w-auto cursor-pointer rounded-sm border border-line bg-card px-2 py-1.5 text-sm";

function LikeButton({ target }: { target: string | null }) {
  const { user } = useAuth();
  const { data } = useTargetLikes(target);
  const toggle = useToggleTargetLike(target);
  if (!target) return null;
  const like = () => {
    if (!user) return toast("Sign in with Google to like stories.");
    toggle.mutate(undefined, { onError: (error) => toast(`Could not like: ${errorMessage(error)}`) });
  };
  return (
    <Button
      size="sm"
      variant="outline"
      aria-pressed={!!data?.liked}
      aria-label="Like this story"
      disabled={toggle.isPending}
      className="aria-pressed:border-like aria-pressed:bg-like aria-pressed:text-white dark:aria-pressed:text-[#1a0a10]"
      onClick={like}
    >
      <Heart fill="currentColor" /> <span>{Math.max(0, data?.count ?? 0)}</span>
    </Button>
  );
}

function PlayControls({ studio }: { studio: Studio }) {
  const state = usePlayer();
  const { voiceMode } = usePreferences();
  const mine = !!studio.trackKey && state.track?.key === studio.trackKey;
  const loading = mine && state.status === "loading";
  const playing = mine && state.status === "playing";
  const disabled = !studio.current || studio.prep.locked;

  const changeVoice = (mode: VoiceMode) => {
    setVoiceMode(mode);
    if (mine) studio.playFrom(Math.max(0, state.sentence));
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <Button size="icon-lg" className="on-blue" disabled={disabled} onClick={studio.play} aria-label={loading ? "Loading the voice" : playing ? "Pause" : "Play"}>
          {loading ? (
            <span className="size-[26px] animate-spin rounded-full border-[3px] border-current border-r-transparent" aria-hidden />
          ) : playing ? (
            <Pause fill="currentColor" />
          ) : (
            <Play fill="currentColor" />
          )}
        </Button>
        <Button size="icon" variant="ghost" disabled={disabled} onClick={studio.replay} aria-label="Replay from start" title="Replay">
          <RotateCcw />
        </Button>
        <label className="flex items-center gap-1.5 text-[13px] font-bold">
          Speed
          <select className={miniSelect} value={state.speed} onChange={(event) => player.setSpeed(Number(event.target.value))}>
            {SPEEDS.map((speed) => (
              <option key={speed} value={speed}>
                {speed}×
              </option>
            ))}
          </select>
        </label>
        {NATURAL_VOICE && (
          <label className="flex items-center gap-1.5 text-[13px] font-bold">
            Voice
            <select className={miniSelect} value={voiceMode} onChange={(event) => changeVoice(event.target.value as VoiceMode)}>
              <option value="natural">Natural AI</option>
              <option value="phone">Phone (offline)</option>
            </select>
          </label>
        )}
        {studio.current && <span className="text-sm text-muted-foreground">{listeningTime(studio.current.text)}</span>}
      </div>
      <ProgressBar value={mine ? state.progress : 0} className="h-2" />
      {mine && <PlayerNotice notice={state.status === "loading" ? "Loading…" : state.notice || (state.status === "playing" ? (state.engine === "natural" ? "Natural AI voice" : state.engine === "phone" ? "Phone voice" : "") : "")} />}
    </>
  );
}

function PlayerNotice({ notice }: { notice: string }) {
  return notice ? <p className="text-sm text-muted-foreground" aria-live="polite">{notice}</p> : null;
}

function AfterStory({ studio, place }: { studio: Studio; place: Place }) {
  const state = usePlayer();
  const { current, mode, aiOptions } = studio;
  if (!current) return null;
  const mine = state.track?.key === studio.trackKey;
  const isAi = mode === "ai";

  const save = () => {
    const saved = toggleSaved({
      id: `ai:${hash(current.text)}`,
      type: "ai",
      placeId: place.id,
      title: `${place.name} · ${NARRATORS[aiOptions.narrator].label} · ${STYLES[aiOptions.style].label}`,
      text: current.text,
      lang: current.lang,
    });
    toast(saved ? "Story saved to My journey: you can play it later, even offline." : "Removed from My journey.");
  };

  const download = () => {
    const url = player.naturalAudioUrl();
    if (!url) return toast("Play with the Natural AI voice first.");
    const link = document.createElement("a");
    link.href = url;
    link.download = `${place.id}-${current.lang}.wav`;
    link.click();
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <LikeButton target={studio.likeTarget} />
      {isAi && (
        <Button size="sm" variant="tea" disabled={studio.prep.locked || !!studio.writing} loading={studio.writing === "continue"} onClick={studio.continueStory}>
          <CornerDownRight /> {studio.writing === "continue" ? "Continuing…" : "What happened next?"}
        </Button>
      )}
      {isAi && (
        <Button size="sm" variant="outline" onClick={save}>
          <Bookmark /> Save this story
        </Button>
      )}
      {mine && state.engine === "natural" && (
        <Button size="sm" variant="outline" onClick={download}>
          <Download /> Download audio
        </Button>
      )}
    </div>
  );
}

function StudioBody({ studio }: { studio: Studio }) {
  const { phase, current, writing, streamText, mode } = studio;
  if (writing === "new") return <p className="whitespace-pre-wrap text-muted-foreground">{streamText}</p>;
  if (phase === "searching") return <p className="text-muted-foreground">Looking for a saved story…</p>;
  if (phase === "choose" && mode === "ai") {
    return (
      <p className="text-muted-foreground">
        Choose a style, narrator, length and audience, then tap <b>Create story</b>. <OfflineHint />
      </p>
    );
  }
  if (!current || phase === "loading") return <p className="text-muted-foreground">Loading…</p>;
  return (
    <>
      <Transcript text={current} trackKey={studio.trackKey} onSentence={studio.tapSentence} />
      {writing === "continue" && <p className="whitespace-pre-wrap text-muted-foreground">{streamText}</p>}
    </>
  );
}

function OfflineHint() {
  const online = useOnline();
  return online && !DEMO_MODE ? null : <>AI is offline right now, so you&apos;ll get the heritage story instead.</>;
}

export function StoryStudio({ studio, place }: { studio: Studio; place: Place }) {
  const busyWriting = !!studio.writing;
  return (
    <Card className="grid gap-3">
      <Tabs value={studio.mode} onValueChange={(value) => studio.setMode(value as StoryMode)}>
        <TabsList>
          <TabsTrigger value="heritage" disabled={busyWriting}>
            {place.community ? "About this place" : "Heritage story"}
          </TabsTrigger>
          {!place.community && (
            <TabsTrigger value="ai" disabled={busyWriting}>
              <Sparkles /> AI storyteller
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>

      {studio.mode === "ai" && (
        <div className="grid gap-1 rounded-sm bg-tint p-3" inert={busyWriting}>
          <AiOptions value={studio.aiOptions} onChange={studio.chooseOption} />
          <div className="flex flex-wrap items-center gap-2.5">
            <Button disabled={busyWriting || studio.prep.locked} loading={studio.writing === "new"} onClick={studio.createStory}>
              <Sparkles /> {studio.writing === "new" ? "Writing your story…" : studio.aiStory ? "Create new version" : "Create story"}
            </Button>
          </div>
        </div>
      )}

      <PlayControls studio={studio} />
      <PrepIndicator prep={studio.prep.prep} onSkip={studio.playWithPhoneVoice} />
      {studio.status && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {studio.status}
        </p>
      )}
      {studio.mode === "ai" && <Badge variant="info">AI narration: an imagined voice based on verified history</Badge>}
      <StudioBody studio={studio} />
      <AfterStory studio={studio} place={place} />
      <Sources place={place} mode={studio.mode} />
    </Card>
  );
}
