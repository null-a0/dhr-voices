// Microphone recording with MediaRecorder. Low bitrate so a 2-minute story fits in one Firestore document.
import { MAX_RECORD_SECONDS } from './config.js';

const MAX_B64 = 950_000; // Firestore doc limit is ~1 MiB

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

export async function startRecording({ onTick, onLevel, onStop }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
  const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported?.(m)) || '';
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 });
  const chunks = [];
  const t0 = Date.now();

  // Level meter so people can see the mic is working.
  let ctx, raf;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const an = ctx.createAnalyser(); an.fftSize = 256;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.frequencyBinCount);
    const loop = () => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); onLevel?.(m / 128); raf = requestAnimationFrame(loop); };
    loop();
  } catch {}

  const timer = setInterval(() => {
    const s = Math.floor((Date.now() - t0) / 1000);
    onTick?.(s);
    if (s >= MAX_RECORD_SECONDS) stop();
  }, 250);

  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.onstop = async () => {
    clearInterval(timer); cancelAnimationFrame(raf); ctx?.close(); stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' });
    const data = await blobToBase64(blob);
    const seconds = Math.round((Date.now() - t0) / 1000);
    if (data.length > MAX_B64) onStop?.({ error: `Recording is too large for this browser (${Math.round(data.length / 1024)} KB). Please keep it shorter, about ${Math.max(20, Math.floor(seconds * MAX_B64 / data.length) - 5)} seconds.` });
    else onStop?.({ blob, audio: { data, mime: blob.type }, seconds, url: URL.createObjectURL(blob) });
  };
  rec.start(1000);
  function stop() { if (rec.state !== 'inactive') rec.stop(); }
  return { stop };
}

export const blobToBase64 = (blob) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(',')[1]);
  r.onerror = rej; r.readAsDataURL(blob);
});

export const base64ToUrl = (b64, mime) => {
  const bin = atob(b64); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([arr], { type: mime }));
};
