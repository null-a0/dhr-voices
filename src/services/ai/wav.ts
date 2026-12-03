import { base64ToBlob, base64ToBytes } from "@/lib/encoding";

const DEFAULT_SAMPLE_RATE = 24_000;
const HEADER_BYTES = 44;

/**
 * Gemini returns raw 16-bit mono PCM ("audio/L16;codec=pcm;rate=24000"). Browsers can't play that,
 * so it is wrapped in a WAV header. Audio that is already in a playable format is returned as is.
 */
export function toPlayableAudio(base64: string, mime = ""): Blob {
  if (/wav|mpeg|mp3|ogg/i.test(mime)) return base64ToBlob(base64, mime);

  const sampleRate = Number(mime.match(/rate=(\d+)/)?.[1] ?? DEFAULT_SAMPLE_RATE);
  const pcm = base64ToBytes(base64);
  const buffer = new ArrayBuffer(HEADER_BYTES + pcm.length);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };

  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(36, "data");
  view.setUint32(40, pcm.length, true);
  new Uint8Array(buffer, HEADER_BYTES).set(pcm);

  return new Blob([buffer], { type: "audio/wav" });
}
