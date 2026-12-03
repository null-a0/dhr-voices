"use client";
import Link from "next/link";
import { useState } from "react";
import { Play, Sparkles, Volume2 } from "lucide-react";
import { LANG_CODES, ROLES } from "@/config/app";
import { TrackButton } from "@/components/shared/track-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { cardClasses } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/async";
import { base64ToObjectUrl } from "@/lib/encoding";
import { langName } from "@/lib/languages";
import { placeHref } from "@/lib/routes";
import { splitSentences, timeAgo } from "@/lib/text";
import { cn } from "@/lib/utils";
import { translateAll } from "@/services/ai/translate";
import { player } from "@/services/audio/player";
import { matchVoice } from "@/services/audio/voice-match";
import { approveStory, deleteStory, makeMatchedVoices, rejectStory, saveEdits, withEdits } from "@/services/admin/review";
import { findPlace } from "@/services/places/community-places";
import { repositories } from "@/services/repositories";
import { recordingUrl } from "@/services/stories/community-stories";
import { toast } from "@/services/toast";
import type { ByLang, CommunityPlaceDoc, Story, StoryStatus, VoiceProfile } from "@/types";
import { QrCode } from "./qr-code";

type Action = "photo" | "translate" | "save" | "approve" | "voices" | "reject" | "delete";

function voiceLabel(voice: VoiceProfile | null | undefined) {
  if (!voice) return 'Storyteller\'s voice not analysed yet: "Prepare matched voices" will detect it.';
  const tone = voice.tone ? `, ${voice.tone}` : "";
  return `Storyteller's voice: ${voice.gender}, ${voice.age}, ${voice.pace} pace${tone} → translations read by AI voice "${matchVoice(voice).voice}".`;
}

const initialTexts = (story: Story): ByLang =>
  Object.fromEntries(LANG_CODES.map((lang) => [lang, lang === story.lang ? story.text : (story.translations[lang] ?? "")]));

const filled = (texts: ByLang): ByLang =>
  Object.fromEntries(Object.entries(texts).filter(([, text]) => text?.trim()).map(([lang, text]) => [lang, text!.trim()]));

/** Shown after approving a story with a new place: its QR code, ready to print. */
function PublishedPlace({ place }: { place: CommunityPlaceDoc }) {
  return (
    <article className={cn(cardClasses, "col-span-full p-[18px]")}>
      <h3 className="mb-2 text-xl font-bold">{place.name} is now public</h3>
      <div className="flex flex-wrap items-center gap-3">
        <QrCode placeId={place.id} className="w-[140px] flex-none rounded-sm bg-white p-1.5" />
        <div>
          <p>Visitors who scan this QR code open the place&apos;s page and hear its stories.</p>
          <p className="mt-2 flex flex-wrap gap-2.5">
            <Link href={`/qr?place=${encodeURIComponent(place.id)}`} className={buttonVariants({ size: "sm" })}>
              Print QR code
            </Link>
            <Link href={placeHref(place.id)} className={buttonVariants({ size: "sm", variant: "outline" })}>
              Open the place
            </Link>
          </p>
        </div>
      </div>
    </article>
  );
}

interface ReviewCardProps {
  story: Story;
  tab: StoryStatus;
  /** A place proposed with this story that isn't published yet. */
  proposedPlace: CommunityPlaceDoc | null;
  placeName: string;
  /** The story left this list (approved, rejected or deleted). */
  onDone: () => void;
}

export function ReviewCard({ story: initial, tab, proposedPlace, placeName, onDone }: ReviewCardProps) {
  const [story, setStory] = useState(initial);
  const [texts, setTexts] = useState<ByLang>(() => initialTexts(initial));
  const [placeEdits, setPlaceEdits] = useState({ name: proposedPlace?.name ?? "", description: proposedPlace?.description ?? "" });
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [working, setWorking] = useState<Action | null>(null);
  const [progress, setProgress] = useState("");
  const [published, setPublished] = useState<CommunityPlaceDoc | null>(null);

  if (published) return <PublishedPlace place={published} />;

  /** Runs one action at a time. */
  const run = async (name: Action, action: () => Promise<void>) => {
    setWorking(name);
    setProgress("");
    try {
      await action();
    } catch (error) {
      toast(`Error: ${errorMessage(error)}`);
    }
    setWorking(null);
    setProgress("");
  };

  const makeVoices = (fromStory: Story, onStep: (message: string) => void = () => {}) =>
    makeMatchedVoices(fromStory, onStep, langName).then(({ story: updated, ready }) => {
      setStory(updated);
      return ready;
    });

  const actions = {
    showPhoto: () =>
      run("photo", async () => {
        const photo = await repositories.stories.photo(story.id);
        if (photo) setPhotoUrl(base64ToObjectUrl(photo.data, photo.mime));
        else toast("No photo found.");
      }),
    translate: () =>
      run("translate", async () => {
        const source = texts[story.lang] || story.text;
        const all = await translateAll(source, story.lang);
        setTexts((current) => ({ ...current, ...all }));
        toast("Translated. Check, then Save or Approve.");
      }),
    save: () =>
      run("save", async () => {
        await saveEdits(story, filled(texts));
        toast("Saved.");
      }),
    approve: () =>
      run("approve", async () => {
        const translations = filled(texts);
        const place = await approveStory(
          story,
          translations,
          proposedPlace ? { place: proposedPlace, edits: placeEdits } : null,
          setProgress,
        );
        toast("Approved: now public. Making its natural voices in every language…");
        // Every language gets its natural voice now, once, stored for everyone.
        void makeVoices({ ...withEdits(story, translations), status: "approved" }).then(
          (ready) => ready && toast(`${story.name}'s story: ${ready} natural voice${ready > 1 ? "s" : ""} ready in other languages.`),
        );
        if (place) setPublished(place);
        else onDone();
      }),
    voices: () =>
      run("voices", async () => {
        const ready = await makeVoices(withEdits(story, filled(texts)), setProgress);
        toast(ready ? `${ready} voice${ready > 1 ? "s" : ""} ready and stored: visitors hear them instantly.` : "No voices made (natural voice unavailable, or no translations yet).");
      }),
    reject: () =>
      run("reject", async () => {
        await rejectStory(story, tab, proposedPlace);
        toast("Removed from public view.");
        onDone();
      }),
    remove: () =>
      run("delete", async () => {
        await deleteStory(story);
        toast("Deleted.");
        onDone();
      }),
  };

  const busy = working !== null;
  const playRecording = () =>
    player.play({ key: `adm:${story.id}`, kind: "audio", getSrc: () => recordingUrl(story), title: story.name, subtitle: "Original recording" });

  return (
    <article className={cn(cardClasses, "col-span-full grid content-start gap-3 p-[18px]")}>
      <header className="flex flex-wrap items-start justify-between gap-2.5">
        <div>
          <b className="block text-lg">{story.name}</b>
          <small className="text-sm text-muted-foreground">
            {ROLES[story.role] ?? story.role} · {placeName}
            {proposedPlace ? " (new place)" : ""} · original: {langName(story.lang)} · {timeAgo(story.createdAt)}
          </small>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {story.hasPhoto && (
            <Button size="sm" variant="outline" disabled={busy} onClick={actions.showPhoto}>
              Show photo
            </Button>
          )}
          {story.hasAudio ? (
            <TrackButton size="sm" trackKey={`adm:${story.id}`} onClick={playRecording}>
              <Play fill="currentColor" /> Recording
            </TrackButton>
          ) : (
            <Badge>No audio</Badge>
          )}
        </div>
      </header>

      {proposedPlace && (
        <fieldset className="my-2 grid gap-2.5 rounded-lg border-2 border-dashed border-line p-3.5">
          <legend className="px-1.5 font-bold">
            New place proposed with this story · <Badge variant="sign">{proposedPlace.status}</Badge>
          </legend>
          <Label>
            Name
            <Input maxLength={80} value={placeEdits.name} onChange={(event) => setPlaceEdits({ ...placeEdits, name: event.target.value })} />
          </Label>
          <Label>
            Description ({langName(proposedPlace.lang)})
            <Textarea rows={3} maxLength={1500} value={placeEdits.description} onChange={(event) => setPlaceEdits({ ...placeEdits, description: event.target.value })} />
          </Label>
          <p className="text-sm text-muted-foreground">
            {proposedPlace.lat != null ? (
              <>
                Location:{" "}
                <a href={`https://www.google.com/maps?q=${proposedPlace.lat},${proposedPlace.lng}`} target="_blank" rel="noopener noreferrer">
                  {proposedPlace.lat}, {proposedPlace.lng}
                </a>
              </>
            ) : (
              "No location given."
            )}{" "}
            Approving the story also publishes this place with its own page and QR code.
          </p>
        </fieldset>
      )}

      {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
      {photoUrl && <img src={photoUrl} alt="Submitted photo" className="max-h-80 w-full rounded-sm object-cover" />}
      {story.hasAudio && <p className="text-sm text-muted-foreground">{voiceLabel(story.voice)}</p>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-2.5">
        {LANG_CODES.map((lang) => (
          <label key={lang} className="grid gap-1 text-[13px] font-bold">
            <span className="flex items-center justify-between">
              {langName(lang)}
              {lang === story.lang ? " (original)" : ""}
              <TrackButton
                type="button"
                size="inline"
                variant="link"
                trackKey={`adm:${story.id}${lang}`}
                onClick={() =>
                  player.play({ key: `adm:${story.id}${lang}`, kind: "speech", sentences: splitSentences(texts[lang] ?? ""), lang, title: story.name, subtitle: langName(lang) })
                }
              >
                listen
              </TrackButton>
            </span>
            <Textarea rows={4} value={texts[lang] ?? ""} onChange={(event) => setTexts({ ...texts, [lang]: event.target.value })} />
          </label>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Button size="sm" variant="tea" disabled={busy} loading={working === "translate"} onClick={actions.translate}>
          <Sparkles /> AI translate from original
        </Button>
        <Button size="sm" variant="outline" disabled={busy} loading={working === "save"} onClick={actions.save}>
          Save edits
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          loading={working === "voices"}
          title="Make the translated audio now (voice matched to the storyteller) and cache it for everyone"
          onClick={actions.voices}
        >
          <Volume2 /> {working === "voices" && progress ? progress : "Prepare matched voices"}
        </Button>
        {tab !== "approved" && (
          <Button size="sm" disabled={busy} loading={working === "approve"} onClick={actions.approve}>
            {working === "approve" && progress ? progress : "Approve & publish"}
          </Button>
        )}
        <Button size="sm" variant="outline" disabled={busy} onClick={actions.reject}>
          {tab === "approved" ? "Hide" : "Reject"}
        </Button>
        {tab !== "pending" && (
          <Button size="sm" variant="danger" disabled={busy} onClick={actions.remove}>
            Delete
          </Button>
        )}
      </div>
    </article>
  );
}

export function placeNameFor(story: Story, places: Record<string, CommunityPlaceDoc>) {
  return findPlace(story.placeId)?.name ?? places[story.placeId]?.name ?? story.placeId;
}
