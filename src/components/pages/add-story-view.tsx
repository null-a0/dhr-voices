"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { MapPin, Mic, Sparkles, Square } from "lucide-react";
import {
  LANGS,
  LANG_CODES,
  MAX_RECORD_SECONDS,
  ROLES,
  isLang,
} from "@/config/app";
import { PLACES } from "@/data/places";
import { Section } from "@/components/shared/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth, useCommunityPlaces } from "@/hooks/use-stores";
import { errorMessage } from "@/lib/async";
import { langName } from "@/lib/languages";
import { type ResizedPhoto, resizePhoto } from "@/lib/photo";
import { placeHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { aiAvailable } from "@/services/ai/client";
import { transcribe } from "@/services/ai/transcribe";
import { canRecord } from "@/services/audio/recorder";
import { findPlace } from "@/services/places/community-places";
import {
  MAX_NAME_LENGTH,
  MAX_PLACE_DESCRIPTION_LENGTH,
  MAX_PLACE_NAME_LENGTH,
  MAX_STORY_LENGTH,
} from "@/services/repositories/ids";
import { submitStory } from "@/services/stories/submit-story";
import type { LangCode, User, VoiceProfile } from "@/types";
import { InterviewHelper } from "./interview-helper";
import { AuthLoading, SignInPrompt } from "./sign-in-prompt";
import { formatClock, useRecording } from "./use-recording";

const NEW_PLACE = "__new";
const LOCATION_TIMEOUT_MS = 10_000;
const fieldset =
  "grid gap-2.5 rounded-lg border-2 border-dashed border-line p-3.5";
const legend = "px-1.5 font-bold";
const note = "my-2 text-sm text-muted-foreground";

function useLocation() {
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [message, setMessage] = useState(
    "Optional: helps visitors find it nearby."
  );
  const find = () => {
    if (!navigator.geolocation)
      return setMessage("This browser cannot find your location.");
    setMessage("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const found = {
          lat: +position.coords.latitude.toFixed(5),
          lng: +position.coords.longitude.toFixed(5),
        };
        setLocation(found);
        setMessage(`Location added (${found.lat}, ${found.lng}).`);
      },
      (error) =>
        setMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was blocked: that's fine, it's optional."
            : "Could not get your location."
        ),
      { enableHighAccuracy: true, timeout: LOCATION_TIMEOUT_MS }
    );
  };
  return { location, message, find };
}

interface RecordingSectionProps {
  recorder: ReturnType<typeof useRecording>;
  onTranscript: (
    text: string,
    lang: LangCode,
    voice: VoiceProfile | null
  ) => void;
}

function RecordingSection({ recorder, onTranscript }: RecordingSectionProps) {
  const [transcribing, setTranscribing] = useState(false);
  const [message, setMessage] = useState("");
  const recorded = recorder.result?.ok ? recorder.result : null;

  if (!canRecord())
    return (
      <p className={note}>
        This browser cannot record audio. You can still type your story.
      </p>
    );

  const writeOut = async () => {
    if (!recorded) return;
    setTranscribing(true);
    try {
      const transcript = await transcribe(recorded.audio);
      onTranscript(transcript.text, transcript.lang, transcript.voice);
      setMessage(
        `Detected ${langName(transcript.lang)}. Please check the text and fix any mistakes.`
      );
    } catch (error) {
      console.warn(error);
      setMessage(
        aiAvailable()
          ? "AI could not write it out right now. Please type a short summary; your recording is still saved."
          : "Offline: please type a short summary. Your recording is saved and our team can write it out later."
      );
    }
    setTranscribing(false);
  };

  const status =
    recorder.result && !recorder.result.ok
      ? recorder.result.error
      : recorded && !message
        ? `Recorded ${formatClock(recorded.seconds)}. Now tap "Write out my recording", or type the story yourself.`
        : message;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          className={cn(recorder.recording && "rec-live border-rec bg-rec")}
          onClick={() => void recorder.toggle()}
        >
          {recorder.recording ? <Square fill="currentColor" /> : <Mic />}
          {recorder.recording
            ? "Stop recording"
            : recorded
              ? "Record again"
              : "Start recording"}
        </Button>
        <span className="font-bold tabular-nums">
          {formatClock(recorder.seconds)} / {formatClock(MAX_RECORD_SECONDS)}
        </span>
        <span className="bg-tint h-2 w-[120px] overflow-hidden rounded-full">
          <i
            className="bg-tea block h-full transition-[width] duration-75"
            style={{ width: `${Math.min(100, recorder.level * 160)}%` }}
          />
        </span>
      </div>
      {recorded && (
        <audio controls src={recorded.previewUrl} className="w-full" />
      )}
      {recorded && (
        <Button
          type="button"
          size="sm"
          variant="tea"
          className="justify-self-start"
          loading={transcribing}
          disabled={transcribing}
          onClick={writeOut}
        >
          <Sparkles />{" "}
          {transcribing
            ? "Listening to your recording…"
            : message
              ? "Write out again"
              : "Write out my recording (AI)"}
        </Button>
      )}
      {status && <p className={note}>{status}</p>}
    </>
  );
}

function ThankYou({
  name,
  placeName,
  placeId,
  isNew,
}: {
  name: string;
  placeName: string;
  placeId: string;
  isNew: boolean;
}) {
  return (
    <Section narrow className="text-center">
      <h2 className="mb-2">Thank you, {name}!</h2>
      <p>
        Your story about <b>{placeName}</b> was sent for review. It will appear
        on the site once our team approves it.
      </p>
      {isNew && (
        <p className="mt-2">
          Once approved, <b>{placeName}</b> gets its own page and QR code, so
          other visitors can listen to its stories and add theirs.
        </p>
      )}
      <p className="mt-4 flex flex-wrap justify-center gap-3">
        {!isNew && (
          <Link href={placeHref(placeId)} className={buttonVariants()}>
            Back to {placeName}
          </Link>
        )}
        <a href="/add" className={buttonVariants({ variant: "outline" })}>
          Add another
        </a>
      </p>
    </Section>
  );
}

function AddStoryForm({ user }: { user: User }) {
  const preselected = useSearchParams().get("place") ?? "";
  const communityPlaces = useCommunityPlaces();
  const location = useLocation();
  const [name, setName] = useState(user.name ?? "");
  const [role, setRole] = useState(Object.keys(ROLES)[0]);
  const [placeId, setPlaceId] = useState(preselected);
  const [newPlaceName, setNewPlaceName] = useState("");
  const [newPlaceDescription, setNewPlaceDescription] = useState("");
  const [lang, setLang] = useState<LangCode>("en");
  const [text, setText] = useState("");
  const [voice, setVoice] = useState<VoiceProfile | null>(null);
  const [photo, setPhoto] = useState<ResizedPhoto | null>(null);
  const [photoNote, setPhotoNote] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{
    placeId: string;
    placeName: string;
    isNew: boolean;
  } | null>(null);
  const recorder = useRecording();
  const isNewPlace = placeId === NEW_PLACE;

  if (sent) return <ThankYou name={name} {...sent} />;

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhoto(await resizePhoto(file));
      setPhotoNote("Photo added.");
    } catch {
      setPhotoNote("Could not read that photo.");
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!placeId || !text.trim()) return;
    if (!consent)
      return setStatus("Please agree to share your story publicly.");
    if (
      isNewPlace &&
      (newPlaceName.trim().length < 2 || !newPlaceDescription.trim())
    ) {
      return setStatus(
        "Please give the new place a name and a short description."
      );
    }
    setSending(true);
    try {
      const recorded = recorder.result?.ok ? recorder.result.audio : null;
      const savedPlaceId = await submitStory(
        {
          name: name.trim(),
          role,
          placeId: isNewPlace ? null : placeId,
          newPlace: isNewPlace
            ? {
                name: newPlaceName.trim(),
                description: newPlaceDescription.trim(),
                location: location.location,
              }
            : null,
          lang,
          text: text.trim(),
          recording: recorded,
          voice,
          photo: photo && { data: photo.data, mime: photo.mime },
        },
        user,
        setStatus
      );
      setSent({
        placeId: savedPlaceId,
        placeName: isNewPlace
          ? newPlaceName.trim()
          : (findPlace(placeId)?.name ?? placeId),
        isNew: isNewPlace,
      });
    } catch (error) {
      setStatus(`Could not save: ${errorMessage(error)}`);
      setSending(false);
    }
  };

  return (
    <Section narrow>
      <h2 className="mb-1.5">Add your story</h2>
      <p className="text-muted-foreground mb-[18px]">
        Record your voice in any language, or type. We write out your recording
        and translate it into English, Hindi, Nepali and Bengali. Our team
        reviews every story before it goes public.
      </p>
      <form className="grid gap-4" onSubmit={submit}>
        <Label>
          Your name
          <Input
            required
            maxLength={MAX_NAME_LENGTH}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Label>
        <Label>
          You are a
          <NativeSelect
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            {Object.entries(ROLES).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Label>
        <Label>
          Place
          <NativeSelect
            required
            value={placeId}
            onChange={(event) => setPlaceId(event.target.value)}
          >
            <option value="">Choose a station or site</option>
            <optgroup label="Stations and sights">
              {PLACES.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </optgroup>
            {communityPlaces.length > 0 && (
              <optgroup label="Places added by the community">
                {communityPlaces.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </optgroup>
            )}
            <option value={NEW_PLACE}>
              ➕ A new place that isn&apos;t listed
            </option>
          </NativeSelect>
        </Label>

        {isNewPlace && (
          <fieldset className={fieldset}>
            <legend className={legend}>About the new place</legend>
            <p className={note}>
              After our team approves your story, this place gets its own page
              and QR code, so other visitors can listen to its stories and add
              their own.
            </p>
            <Label>
              Name of the place
              <Input
                required
                maxLength={MAX_PLACE_NAME_LENGTH}
                placeholder="e.g. Old Mirik bridge"
                value={newPlaceName}
                onChange={(event) => setNewPlaceName(event.target.value)}
              />
            </Label>
            <Label>
              Describe the place in a few sentences (what it is, where it is,
              why it matters)
              <Textarea
                required
                rows={4}
                maxLength={MAX_PLACE_DESCRIPTION_LENGTH}
                value={newPlaceDescription}
                onChange={(event) => setNewPlaceDescription(event.target.value)}
              />
            </Label>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={location.find}
              >
                <MapPin /> Use my current location
              </Button>
              <span className={note}>{location.message}</span>
            </div>
          </fieldset>
        )}

        <fieldset className={fieldset}>
          <legend className={legend}>
            Record your voice (optional, up to {MAX_RECORD_SECONDS / 60} min)
          </legend>
          <InterviewHelper
            place={isNewPlace ? null : (findPlace(placeId) ?? null)}
            placeName={isNewPlace ? newPlaceName.trim() : undefined}
            role={role}
            lang={lang}
          />
          <RecordingSection
            recorder={recorder}
            onTranscript={(transcript, detectedLang, detectedVoice) => {
              setText(transcript);
              setLang(detectedLang);
              setVoice(detectedVoice);
            }}
          />
        </fieldset>

        <fieldset className={fieldset}>
          <legend className={legend}>Add a photo (optional)</legend>
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "cursor-pointer"
              )}
            >
              Choose or take a photo
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(event) => void pickPhoto(event.target.files?.[0])}
              />
            </label>
            <span className={note}>{photoNote}</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local data URL */}
          {photo && (
            <img
              src={photo.url}
              alt="Your photo"
              className="max-h-80 w-full rounded-sm object-cover"
            />
          )}
          <p className={note}>
            Only share photos you took yourself, or have permission to share.
          </p>
        </fieldset>

        <Label>
          Language of your story
          <NativeSelect
            value={lang}
            onChange={(event) =>
              isLang(event.target.value) && setLang(event.target.value)
            }
          >
            {LANG_CODES.map((code) => (
              <option key={code} value={code}>
                {LANGS[code].label} · {LANGS[code].native}
              </option>
            ))}
          </NativeSelect>
        </Label>
        <Label>
          Your story (check and correct the text)
          <Textarea
            required
            rows={8}
            maxLength={MAX_STORY_LENGTH}
            placeholder="Tell us a memory of the toy train or this place…"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </Label>
        <label className="flex items-start gap-2.5 text-sm">
          <Checkbox checked={consent} onCheckedChange={setConsent} />
          <span>
            I agree to share my story{canRecord() ? ", voice recording" : ""}{" "}
            and photo publicly on this site, and I have permission from anyone
            mentioned.
          </span>
        </label>
        <Button type="submit" size="lg" disabled={sending} loading={sending}>
          Submit for review
        </Button>
        <p className={note} aria-live="polite">
          {status}
        </p>
      </form>
    </Section>
  );
}

export function AddStoryView() {
  const { user, ready } = useAuth();
  if (!ready) return <AuthLoading />;
  if (!user) {
    return (
      <SignInPrompt title="Add your story">
        <p>
          Sign in with Google to record or write a story. Listening never needs
          a login.
        </p>
      </SignInPrompt>
    );
  }
  return <AddStoryForm user={user} />;
}
