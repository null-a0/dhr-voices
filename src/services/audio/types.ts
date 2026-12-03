import type { LangCode } from "@/types";

interface TrackBase {
  /** Identifies the track; the button that started it carries the same key to show its state. */
  key: string;
  title: string;
  subtitle?: string;
  /** A photo shared with the story, shown while it plays. */
  image?: () => Promise<string | null>;
  imageAlt?: string;
  /** Called when the track plays to the end (e.g. to prepare other languages in the background). */
  onDone?: () => void;
}

/** Text read aloud sentence by sentence, by the natural AI voice or the phone's voice. */
export interface SpeechTrack extends TrackBase {
  kind: "speech";
  sentences: string[];
  lang: LangCode;
  /** Phone-voice rate and pitch (narrator personality). */
  rate?: number;
  pitch?: number;
  /** Fetches the natural voice: audio, a URL to stream, or null to use the phone voice. */
  natural?: () => Promise<Blob | string | null>;
}

/** A real recording. */
export interface RecordingTrack extends TrackBase {
  kind: "audio";
  getSrc: () => Promise<string | null>;
}

export type Track = SpeechTrack | RecordingTrack;

export type PlayerStatus = "idle" | "loading" | "playing" | "paused" | "ended" | "error";
export type PlayerEngine = "natural" | "phone" | "audio" | null;

export interface PlayerState {
  track: Track | null;
  status: PlayerStatus;
  /** 0–1 through the track. */
  progress: number;
  /** Index of the sentence being spoken (speech tracks), -1 otherwise. */
  sentence: number;
  engine: PlayerEngine;
  error: string | null;
  /** A note for the listener, e.g. why the phone voice is reading. */
  notice: string;
  speed: number;
  queue: Track[];
  queueIndex: number;
}
