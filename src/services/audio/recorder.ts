// Microphone recording. A low bitrate keeps a 2-minute story inside one Firestore document.
import { MAX_RECORD_SECONDS } from "@/config/app";
import { blobToBase64 } from "@/lib/encoding";
import type { MediaData } from "@/types";

/** Firestore's document limit is ~1 MiB; base64 adds a third. */
const MAX_BASE64_CHARS = 950_000;
const BITRATE = 32_000;
const PREFERRED_TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];

export const canRecord = () =>
  typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && "MediaRecorder" in window;

export type RecordingResult =
  | { ok: true; audio: MediaData; seconds: number; previewUrl: string }
  | { ok: false; error: string };

export interface RecordingCallbacks {
  /** Seconds recorded so far. */
  onTick?: (seconds: number) => void;
  /** Input level 0–1, so people can see the microphone is working. */
  onLevel?: (level: number) => void;
  onStop: (result: RecordingResult) => void;
}

export async function startRecording({ onTick, onLevel, onStop }: RecordingCallbacks): Promise<{ stop: () => void }> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  });
  const mimeType = PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported?.(type)) ?? "";
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: BITRATE });
  const chunks: Blob[] = [];
  const startedAt = Date.now();
  const elapsedSeconds = () => Math.floor((Date.now() - startedAt) / 1000);

  const meter = onLevel ? startLevelMeter(stream, onLevel) : null;
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  const timer = setInterval(() => {
    onTick?.(elapsedSeconds());
    if (elapsedSeconds() >= MAX_RECORD_SECONDS) stop();
  }, 250);

  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.onstop = async () => {
    clearInterval(timer);
    meter?.stop();
    stream.getTracks().forEach((track) => track.stop());

    const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
    const data = await blobToBase64(blob);
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    if (data.length > MAX_BASE64_CHARS) {
      onStop({ ok: false, error: tooLargeMessage(data.length, seconds) });
      return;
    }
    onStop({ ok: true, audio: { data, mime: blob.type }, seconds, previewUrl: URL.createObjectURL(blob) });
  };

  recorder.start(1000);
  return { stop };
}

function tooLargeMessage(base64Length: number, seconds: number) {
  const suggested = Math.max(20, Math.floor((seconds * MAX_BASE64_CHARS) / base64Length) - 5);
  return `Recording is too large for this browser (${Math.round(base64Length / 1024)} KB). Please keep it shorter, about ${suggested} seconds.`;
}

function startLevelMeter(stream: MediaStream, onLevel: (level: number) => void): { stop: () => void } | null {
  try {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const measure = () => {
      analyser.getByteTimeDomainData(samples);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128));
      onLevel(peak / 128);
      frame = requestAnimationFrame(measure);
    };
    measure();
    return {
      stop: () => {
        cancelAnimationFrame(frame);
        void context.close();
      },
    };
  } catch {
    return null;
  }
}
