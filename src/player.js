// One global player for everything.
//  • Story tracks are split into sentences, so the transcript can highlight the sentence being spoken,
//    you can tap a sentence to jump there, change speed, replay, and switch language mid-story.
//  • Engines: 'natural' (Gemini AI voice → audio file), 'phone' (browser speechSynthesis, works offline),
//    'audio' (a real voice recording). If the natural voice fails, it falls back to the phone voice.
import { LANGS } from './config.js';
import { TTS_REASON, ttsErrorKind } from './ai.js';

const synth = window.speechSynthesis;
let voices = [];
const loadVoices = () => { voices = synth ? synth.getVoices() : []; };
if (synth) { loadVoices(); synth.onvoiceschanged = loadVoices; }

export function voiceFor(lang) {
  if (!voices.length) loadVoices();
  for (const code of LANGS[lang]?.tts || ['en']) {
    const c = code.toLowerCase();
    const exact = voices.find((v) => v.lang.toLowerCase().replace('_', '-') === c);
    if (exact) return { voice: exact, code };
    const pre = voices.find((v) => v.lang.toLowerCase().startsWith(c.split('-')[0]));
    if (pre) return { voice: pre, code: pre.lang };
  }
  return { voice: null, code: LANGS[lang]?.tts[0] || 'en-IN' };
}
export const hasVoice = (lang) => { const v = voiceFor(lang); return !!v.voice && v.code.toLowerCase().startsWith(LANGS[lang].tts[0].split('-')[0]); };
export const ttsSupported = !!synth;

// Split text into sentences (handles English . ! ? and Hindi/Nepali/Bengali danda ।).
export function splitSentences(text) {
  const parts = (String(text).match(/[^.!?।॥\n]+[.!?।॥]*["'”’)]*\s*/g) || [text]).map((s) => s.trim()).filter(Boolean);
  // merge very short fragments into the previous sentence
  return parts.reduce((acc, s) => { if (acc.length && s.length < 12) acc[acc.length - 1] += ' ' + s; else acc.push(s); return acc; }, []);
}

const audio = new Audio();
audio.preload = 'auto';

const state = {
  track: null, status: 'idle', progress: 0, sentence: -1, engine: null, error: null,
  speed: Number(localStorage.getItem('speed')) || 1, queue: [], qIndex: -1, notice: ''
};
const subs = new Set();
const emit = () => subs.forEach((fn) => fn({ ...state }));
let token = 0;          // cancels stale callbacks
let starts = [];        // char offset where each sentence starts
let total = 1;

/* track = {
     key, title, subtitle,
     kind: 'speech' | 'audio',
     sentences: [..], lang, rate, pitch,                // speech
     natural: async () => Blob|null  (optional)          // speech, natural voice provider
     getSrc: async () => url                             // audio (real recording)
   } */
function prepare(track) {
  if (track.kind !== 'speech') { starts = []; total = 1; return; }
  starts = []; let n = 0;
  for (const s of track.sentences) { starts.push(n); n += s.length + 1; }
  total = Math.max(1, n);
}
const sentenceAt = (char) => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= char) i++; return i; };

async function start(track, at = 0) {
  stopEngines();
  const my = ++token;
  state.track = track; state.status = 'loading'; state.error = null; state.notice = '';
  state.sentence = track.kind === 'speech' ? at : -1; state.progress = track.kind === 'speech' ? (starts[at] || 0) / total : 0;
  prepare(track);
  state.progress = track.kind === 'speech' ? (starts[at] || 0) / total : 0;
  emit();
  try {
    if (track.kind === 'audio') {
      const src = await track.getSrc();
      if (my !== token) return;
      if (!src) throw new Error('Recording not available offline.');
      state.engine = 'audio';
      audio.src = src; audio.playbackRate = state.speed;
      await audio.play();
      state.status = 'playing'; emit();
      return;
    }
    // speech: try the natural AI voice first
    if (track.natural) {
      let blob = null, failed = false;
      try { blob = await track.natural(); } catch (e) { failed = e; console.warn('natural voice failed', e); }
      if (my !== token) return;
      if (blob) {
        state.engine = 'natural';
        if (track._url?.startsWith('blob:')) URL.revokeObjectURL(track._url);
        track._url = typeof blob === 'string' ? blob : URL.createObjectURL(blob); // a URL streams from Storage
        audio.src = track._url; audio.playbackRate = state.speed;
        await new Promise((res) => { if (audio.readyState >= 1) res(); else audio.onloadedmetadata = () => res(); setTimeout(res, 3000); });
        if (my !== token) return;
        if (at > 0 && audio.duration) audio.currentTime = audio.duration * (starts[at] / total);
        await audio.play();
        state.status = 'playing'; emit();
        return;
      }
      if (failed) state.notice = failed.quota
        ? 'Free natural-voice limit reached for now: the phone voice is reading. The natural voice will be made and saved as soon as the limit allows.'
        : `Natural voice not available (${TTS_REASON[failed.kind || ttsErrorKind(failed)] || TTS_REASON.other}): the phone voice is reading.`;
    }
    if (!synth) throw new Error('This browser cannot speak text.');
    state.engine = 'phone';
    speakFrom(at, my);
  } catch (e) {
    if (my !== token) return;
    state.status = 'error'; state.error = e.message || 'Could not play.'; emit();
  }
}

// Phone voice: one sentence at a time (reliable pause/resume/jump on Android & iOS).
function speakFrom(i, my) {
  const t = state.track;
  if (my !== token || !t) return;
  if (i >= t.sentences.length) return finished();
  state.sentence = i; state.status = 'playing'; state.progress = starts[i] / total; emit();
  const { voice, code } = voiceFor(t.lang || 'en');
  const u = new SpeechSynthesisUtterance(t.sentences[i]);
  u.lang = code; if (voice) u.voice = voice;
  u.rate = Math.min(2, (t.rate || 1) * state.speed); u.pitch = t.pitch || 1;
  u.onboundary = (e) => { if (my === token) { state.progress = Math.min(1, (starts[i] + e.charIndex) / total); emit(); } };
  u.onend = () => { if (my === token && state.status === 'playing') speakFrom(i + 1, my); };
  u.onerror = (e) => {
    if (my !== token || e.error === 'interrupted' || e.error === 'canceled') return;
    state.status = 'error'; state.error = 'Voice error: ' + e.error; emit();
  };
  synth.cancel();
  synth.speak(u);
}

audio.ontimeupdate = () => {
  if (!audio.duration || !state.track) return;
  state.progress = audio.currentTime / audio.duration;
  if (state.engine === 'natural') state.sentence = sentenceAt(state.progress * total);
  emit();
};
audio.onended = () => { if (state.engine === 'natural' || state.engine === 'audio') finished(); };
audio.onerror = () => { if (state.engine === 'audio' || state.engine === 'natural') { state.status = 'error'; state.error = 'Could not play this audio on this device.'; emit(); } };

function finished() {
  state.status = 'ended'; state.progress = 1; emit();
  // e.g. make + save this story's natural voice in the other languages (in the background)
  try { state.track?.onDone?.(); } catch (e) { console.warn(e); }
  if (state.queue.length && state.qIndex < state.queue.length - 1) setTimeout(() => next(), 700);
}
function stopEngines() { token++; if (synth) synth.cancel(); audio.pause(); }
function next() { if (state.qIndex < state.queue.length - 1) { state.qIndex++; start(state.queue[state.qIndex]); } }

export const player = {
  on(fn) { subs.add(fn); fn({ ...state }); return () => subs.delete(fn); },
  play(track, at = 0) { state.queue = []; state.qIndex = -1; start(track, at); },
  playQueue(tracks) { if (!tracks.length) return; state.queue = tracks; state.qIndex = 0; start(tracks[0]); },
  next,
  pause() {
    if (state.status !== 'playing') return;
    if (state.engine === 'phone') { token++; synth.cancel(); } else audio.pause();
    state.status = 'paused'; emit();
  },
  resume() {
    if (state.status !== 'paused') return;
    if (state.engine === 'phone') { const my = ++token; speakFrom(Math.max(0, state.sentence), my); }
    else { audio.play(); state.status = 'playing'; emit(); }
  },
  toggle() {
    if (!state.track) return;
    if (state.status === 'playing') player.pause();
    else if (state.status === 'paused') player.resume();
    else player.replay();
  },
  replay() { if (state.track) start(state.track, 0); },
  // Jump to a sentence (tap on transcript).
  seek(i) {
    const t = state.track; if (!t || t.kind !== 'speech') return;
    if (state.engine === 'natural' && audio.duration) { audio.currentTime = audio.duration * (starts[i] / total); if (state.status !== 'playing') { audio.play(); state.status = 'playing'; } emit(); }
    else { stopEngines(); state.engine = 'phone'; const my = token; speakFrom(i, my); }
  },
  setSpeed(r) {
    state.speed = r; try { localStorage.setItem('speed', r); } catch {}
    if (state.engine === 'natural' || state.engine === 'audio') audio.playbackRate = r;
    else if (state.engine === 'phone' && state.status === 'playing') { const my = ++token; speakFrom(Math.max(0, state.sentence), my); }
    emit();
  },
  stop() { stopEngines(); state.status = 'idle'; state.track = null; state.queue = []; state.progress = 0; state.sentence = -1; emit(); },
  get state() { return { ...state }; },
  // Fraction of the way through the current speech track (used to continue after a language switch).
  position() { return state.track?.kind === 'speech' ? (starts[Math.max(0, state.sentence)] || 0) / total : 0; },
  currentBlob() { return state.engine === 'natural' ? state.track?._url : null; }
};
