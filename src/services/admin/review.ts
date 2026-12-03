// Admin review: approving, hiding and deleting stories, publishing proposed places, and making the
// matched natural voices so visitors never wait.
import { aiAvailable } from "@/services/ai/client";
import { detectVoice } from "@/services/ai/transcribe";
import { translateAll } from "@/services/ai/translate";
import { repositories } from "@/services/repositories";
import { prepareStoryVoices, recordingData } from "@/services/stories/community-stories";
import type { ByLang, CommunityPlaceDoc, LangCode, Story, StoryStatus } from "@/types";

export interface PlaceEdits {
  name: string;
  description: string;
}

/** The text in the original language: the edited one if there is one. */
const originalText = (story: Story, translations: ByLang) => translations[story.lang] || story.text;

/** The story with the admin's edited texts. */
export const withEdits = (story: Story, translations: ByLang): Story => ({
  ...story,
  text: originalText(story, translations),
  translations,
});

export function saveEdits(story: Story, translations: ByLang) {
  return repositories.stories.update(story.id, { text: originalText(story, translations), translations });
}

/** A place proposed with a story is published first, so the story never points at a hidden place. */
async function publishPlace(place: CommunityPlaceDoc, edits: PlaceEdits, onStep: (message: string) => void): Promise<CommunityPlaceDoc> {
  const name = edits.name.trim() || place.name;
  const description = edits.description.trim() || place.description;
  let translations = place.translations;
  if (description !== place.description) {
    translations = { [place.lang]: description };
    if (aiAvailable()) {
      onStep("Translating the place…");
      translations = await translateAll(description, place.lang).catch(() => translations);
    }
  }
  const published = { ...place, status: "approved" as const, name, description, translations };
  await repositories.places.update(place.id, { status: "approved", name, description, translations });
  return published;
}

export async function approveStory(
  story: Story,
  translations: ByLang,
  proposed: { place: CommunityPlaceDoc; edits: PlaceEdits } | null,
  onStep: (message: string) => void,
): Promise<CommunityPlaceDoc | null> {
  const place = proposed ? await publishPlace(proposed.place, proposed.edits, onStep) : null;
  await repositories.stories.update(story.id, { text: originalText(story, translations), translations, status: "approved" });
  return place;
}

/** Hiding an approved story, or rejecting a pending one (and the place proposed with it). */
export async function rejectStory(story: Story, currentTab: StoryStatus, proposedPlace: CommunityPlaceDoc | null) {
  await repositories.stories.update(story.id, { status: currentTab === "approved" ? "hidden" : "rejected" });
  if (proposedPlace) await repositories.places.update(proposedPlace.id, { status: "rejected" });
}

export const deleteStory = (story: Story) => repositories.stories.remove(story);

/**
 * Natural voices for every language except the recorded one (the real voice plays there). Detects
 * the storyteller's voice first if needed (older recordings), so the AI voice sounds like them.
 * Returns the story (with its voice profile) and how many voices are ready.
 */
export async function makeMatchedVoices(story: Story, onStep: (message: string) => void, langLabel: (lang: LangCode) => string) {
  let current = story;
  if (story.hasAudio && !story.voice) {
    onStep("Listening to the recording…");
    try {
      const audio = await recordingData(story);
      if (audio) {
        const voice = await detectVoice(audio);
        await repositories.stories.update(story.id, { voice });
        current = { ...story, voice };
      }
    } catch (error) {
      console.warn(error);
    }
  }
  const ready = await prepareStoryVoices(current, (lang) => onStep(`Making ${langLabel(lang)} voice…`));
  return { story: current, ready };
}
