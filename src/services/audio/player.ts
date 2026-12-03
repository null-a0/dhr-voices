// One player for the whole app.
//  • Speech tracks are split into sentences: the transcript highlights the sentence being spoken,
//    a tap jumps to a sentence, and a language switch can continue from the same point.
//  • Engines: "natural" (Gemini voice audio), "phone" (browser speech, works offline),
//    "audio" (a real recording). If the natural voice fails, the phone voice reads instead.
import { LOCAL_KEYS, readString, writeString } from "@/lib/local-store";
import { isQuotaError, voiceFailReason } from "@/services/ai/errors";
import { phoneVoiceFor, speechSynthesisOrNull } from "./phone-voice";
import type { PlayerState, SpeechTrack, Track } from "./types";

const METADATA_WAIT_MS = 3000;
const QUEUE_GAP_MS = 700;

const INITIAL_STATE: PlayerState = {
  track: null,
  status: "idle",
  progress: 0,
  sentence: -1,
  engine: null,
  error: null,
  notice: "",
  speed: 1,
  queue: [],
  queueIndex: -1,
};

class AudioPlayer {
  private state: PlayerState = INITIAL_STATE;
  private listeners = new Set<() => void>();
  private element: HTMLAudioElement | null = null;
  /** The URL of the natural audio currently loaded (an object URL, or a stream URL). */
  private naturalUrl: string | null = null;
  /** Bumped on every start/stop: callbacks from an older playback ignore themselves. */
  private generation = 0;
  /** Character offset where each sentence starts, and the total, for progress ↔ sentence mapping. */
  private sentenceStarts: number[] = [];
  private totalChars = 1;
  private speedLoaded = false;

  // ── store interface (useSyncExternalStore) ──
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): PlayerState => {
    if (!this.speedLoaded && typeof window !== "undefined") {
      this.speedLoaded = true;
      this.state = { ...this.state, speed: Number(readString(LOCAL_KEYS.speed, "1")) || 1 };
    }
    return this.state;
  };

  getServerState = (): PlayerState => INITIAL_STATE;

  // ── commands ──
  play(track: Track, fromSentence = 0) {
    this.update({ queue: [], queueIndex: -1 });
    void this.start(track, fromSentence);
  }

  playQueue(tracks: Track[]) {
    if (!tracks.length) return;
    this.update({ queue: tracks, queueIndex: 0 });
    void this.start(tracks[0]);
  }

  next() {
    const { queue, queueIndex } = this.state;
    if (queueIndex >= queue.length - 1) return;
    this.update({ queueIndex: queueIndex + 1 });
    void this.start(queue[queueIndex + 1]);
  }

  pause() {
    if (this.state.status !== "playing") return;
    if (this.state.engine === "phone") this.silencePhone();
    else this.element?.pause();
    this.update({ status: "paused" });
  }

  resume() {
    if (this.state.status !== "paused") return;
    if (this.state.engine === "phone") {
      this.speakFrom(Math.max(0, this.state.sentence), ++this.generation);
    } else {
      void this.audio().play();
      this.update({ status: "playing" });
    }
  }

  toggle() {
    const { track, status } = this.state;
    if (!track) return;
    if (status === "playing") this.pause();
    else if (status === "paused") this.resume();
    else void this.start(track, 0);
  }

  replay() {
    if (this.state.track) void this.start(this.state.track, 0);
  }

  /** Jump to a sentence (a tap on the transcript). */
  seek(sentence: number) {
    const { track, engine, status } = this.state;
    if (track?.kind !== "speech") return;
    const element = this.element;
    if (engine === "natural" && element?.duration) {
      element.currentTime = element.duration * this.fractionAt(sentence);
      if (status !== "playing") {
        void element.play();
        this.update({ status: "playing" });
      }
      return;
    }
    this.stopEngines();
    this.update({ engine: "phone" });
    this.speakFrom(sentence, this.generation);
  }

  setSpeed(speed: number) {
    writeString(LOCAL_KEYS.speed, String(speed));
    this.update({ speed });
    const { engine, status, sentence } = this.state;
    if ((engine === "natural" || engine === "audio") && this.element) this.element.playbackRate = speed;
    else if (engine === "phone" && status === "playing") this.speakFrom(Math.max(0, sentence), ++this.generation);
  }

  stop() {
    this.stopEngines();
    this.update({ status: "idle", track: null, queue: [], progress: 0, sentence: -1 });
  }

  /** How far through the current speech track (0–1), to continue after a language switch. */
  position(): number {
    if (this.state.track?.kind !== "speech") return 0;
    return this.fractionAt(Math.max(0, this.state.sentence));
  }

  /** The natural-voice audio now loaded, for "Download audio". */
  naturalAudioUrl(): string | null {
    return this.state.engine === "natural" ? this.naturalUrl : null;
  }

  // ── internals ──
  private update(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  private audio(): HTMLAudioElement {
    if (this.element) return this.element;
    const element = new Audio();
    element.preload = "auto";
    element.addEventListener("timeupdate", () => this.onTimeUpdate());
    element.addEventListener("ended", () => {
      if (this.state.engine === "natural" || this.state.engine === "audio") this.finished();
    });
    element.addEventListener("error", () => {
      if (this.state.engine === "natural" || this.state.engine === "audio") {
        this.update({ status: "error", error: "Could not play this audio on this device." });
      }
    });
    this.element = element;
    return element;
  }

  private onTimeUpdate() {
    const element = this.element;
    if (!element?.duration || !this.state.track) return;
    const progress = element.currentTime / element.duration;
    const sentence = this.state.engine === "natural" ? this.sentenceAt(progress * this.totalChars) : this.state.sentence;
    this.update({ progress, sentence });
  }

  private measure(track: Track) {
    this.sentenceStarts = [];
    this.totalChars = 1;
    if (track.kind !== "speech") return;
    let offset = 0;
    for (const sentence of track.sentences) {
      this.sentenceStarts.push(offset);
      offset += sentence.length + 1;
    }
    this.totalChars = Math.max(1, offset);
  }

  private fractionAt = (sentence: number) => (this.sentenceStarts[sentence] ?? 0) / this.totalChars;

  private sentenceAt(char: number): number {
    let i = 0;
    while (i + 1 < this.sentenceStarts.length && this.sentenceStarts[i + 1] <= char) i++;
    return i;
  }

  private async start(track: Track, fromSentence = 0) {
    this.stopEngines();
    const generation = ++this.generation;
    const isCurrent = () => generation === this.generation;
    this.measure(track);
    const isSpeech = track.kind === "speech";
    this.update({
      track,
      status: "loading",
      error: null,
      notice: "",
      engine: null,
      sentence: isSpeech ? fromSentence : -1,
      progress: isSpeech ? this.fractionAt(fromSentence) : 0,
    });

    try {
      if (track.kind === "audio") {
        await this.playRecording(track, isCurrent);
        return;
      }
      if (track.natural && (await this.playNatural(track, fromSentence, isCurrent))) return;
      if (!isCurrent()) return;
      if (!speechSynthesisOrNull()) throw new Error("This browser cannot speak text.");
      this.update({ engine: "phone" });
      this.speakFrom(fromSentence, generation);
    } catch (error) {
      if (!isCurrent()) return;
      this.update({ status: "error", error: (error as Error)?.message || "Could not play." });
    }
  }

  private async playRecording(track: Extract<Track, { kind: "audio" }>, isCurrent: () => boolean) {
    const src = await track.getSrc();
    if (!isCurrent()) return;
    if (!src) throw new Error("Recording not available offline.");
    const element = this.audio();
    this.update({ engine: "audio" });
    element.src = src;
    element.playbackRate = this.state.speed;
    await element.play();
    this.update({ status: "playing" });
  }

  /** Plays the natural voice. Returns false (with a notice) when the phone voice should read instead. */
  private async playNatural(track: SpeechTrack, fromSentence: number, isCurrent: () => boolean): Promise<boolean> {
    let audio: Blob | string | null = null;
    try {
      audio = (await track.natural?.()) ?? null;
    } catch (error) {
      console.warn("natural voice failed", error);
      if (isCurrent()) {
        this.update({
          notice: isQuotaError(error)
            ? "Free natural-voice limit reached for now: the phone voice is reading. The natural voice will be made and saved as soon as the limit allows."
            : `Natural voice not available (${voiceFailReason(error)}): the phone voice is reading.`,
        });
      }
      return false;
    }
    if (!isCurrent() || !audio) return false;

    if (this.naturalUrl?.startsWith("blob:")) URL.revokeObjectURL(this.naturalUrl);
    this.naturalUrl = typeof audio === "string" ? audio : URL.createObjectURL(audio);
    const element = this.audio();
    this.update({ engine: "natural" });
    element.src = this.naturalUrl;
    element.playbackRate = this.state.speed;
    await waitForMetadata(element);
    if (!isCurrent()) return true;
    if (fromSentence > 0 && element.duration) element.currentTime = element.duration * this.fractionAt(fromSentence);
    await element.play();
    this.update({ status: "playing" });
    return true;
  }

  /** Phone voice: one sentence at a time (reliable pause/resume/jump on Android and iOS). */
  private speakFrom(index: number, generation: number) {
    const track = this.state.track;
    const synth = speechSynthesisOrNull();
    if (generation !== this.generation || track?.kind !== "speech" || !synth) return;
    if (index >= track.sentences.length) {
      this.finished();
      return;
    }
    this.update({ sentence: index, status: "playing", progress: this.fractionAt(index) });

    const { voice, code } = phoneVoiceFor(track.lang);
    const utterance = new SpeechSynthesisUtterance(track.sentences[index]);
    utterance.lang = code;
    if (voice) utterance.voice = voice;
    utterance.rate = Math.min(2, (track.rate ?? 1) * this.state.speed);
    utterance.pitch = track.pitch ?? 1;
    utterance.onboundary = (event) => {
      if (generation !== this.generation) return;
      const char = (this.sentenceStarts[index] ?? 0) + event.charIndex;
      this.update({ progress: Math.min(1, char / this.totalChars) });
    };
    utterance.onend = () => {
      if (generation === this.generation && this.state.status === "playing") this.speakFrom(index + 1, generation);
    };
    utterance.onerror = (event) => {
      if (generation !== this.generation || event.error === "interrupted" || event.error === "canceled") return;
      this.update({ status: "error", error: `Voice error: ${event.error}` });
    };
    synth.cancel();
    synth.speak(utterance);
  }

  private finished() {
    this.update({ status: "ended", progress: 1 });
    try {
      this.state.track?.onDone?.();
    } catch (error) {
      console.warn(error);
    }
    const { queue, queueIndex } = this.state;
    if (queue.length && queueIndex < queue.length - 1) setTimeout(() => this.next(), QUEUE_GAP_MS);
  }

  private silencePhone() {
    this.generation++;
    speechSynthesisOrNull()?.cancel();
  }

  private stopEngines() {
    this.silencePhone();
    this.element?.pause();
  }
}

function waitForMetadata(element: HTMLAudioElement): Promise<void> {
  return new Promise((resolve) => {
    if (element.readyState >= 1) return resolve();
    element.addEventListener("loadedmetadata", () => resolve(), { once: true });
    setTimeout(resolve, METADATA_WAIT_MS);
  });
}

export const player = new AudioPlayer();
export type { PlayerState, Track, SpeechTrack, RecordingTrack } from "./types";
