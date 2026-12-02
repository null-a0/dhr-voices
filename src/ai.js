// All Gemini calls live here. Every feature has a backup, so the demo never shows a broken screen.
// GROUNDING: the AI only gets our verified fact list (places.js) as its knowledge base, and is told
// to use nothing else. Local traditions are passed separately and must be labelled as tradition.
import { MODELS, LANGS, NARRATORS, STYLES, LENGTHS, AUDIENCES, DEMO_MODE, NATURAL_VOICE, TTS_MODELS } from './config.js';
import { fb } from './firebase.js';
import { PLACES, FAQ, byId } from './places.js';

let workingModel = null;
let workingTts = null;
let ttsBroken = false; // after a hard failure (e.g. needs billing) stop trying for this session

export const aiAvailable = () => !DEMO_MODE && !!fb.ai && navigator.onLine;
export const naturalVoiceAvailable = () => NATURAL_VOICE && aiAvailable() && !ttsBroken;

// Each text model has its OWN free limit. On "limit reached" (429) we rest that model and try the next one.
// lite = translations and other simple jobs go to the "lite" model first (most generous free limit),
// saving the main model's limit for writing stories and the guide.
const textResting = {}; // model → time (ms) it can be used again
async function run(request, { json = false, maxTokens = 1200, onText, system, lite = false } = {}) {
  if (!aiAvailable()) throw new Error('AI offline');
  const { getGenerativeModel } = fb.mod.ai;
  const base = lite ? [...MODELS.filter((m) => /lite/.test(m)), ...MODELS.filter((m) => !/lite/.test(m))]
    : workingModel ? [workingModel, ...MODELS.filter((m) => m !== workingModel)] : MODELS;
  const order = base.filter((m) => (textResting[m] || 0) <= Date.now());
  if (!order.length) throw new Error('429 quota: all text models are resting, retry in a minute');
  let lastErr;
  for (const name of order) {
    try {
      const model = getGenerativeModel(fb.ai, {
        model: name,
        ...(system ? { systemInstruction: system } : {}),
        generationConfig: { maxOutputTokens: maxTokens, temperature: json ? 0.2 : 0.8, ...(json ? { responseMimeType: 'application/json' } : {}) }
      });
      let text = '';
      if (onText) {
        const res = await model.generateContentStream(request);
        for await (const chunk of res.stream) { text += chunk.text(); onText(text); }
      } else {
        text = (await model.generateContent(request)).response.text();
      }
      if (!lite) workingModel = name;
      return text.trim();
    } catch (e) {
      lastErr = e;
      const kind = ttsErrorKind(e), msg = String(e?.message || e);
      console.warn(`[ai] ${name}: ${kind} →`, msg.slice(0, 200));
      if (kind === 'limit') { textResting[name] = Date.now() + retryDelayMs(msg); continue; }   // try the next model
      if (kind === 'unavailable' || kind === 'billing') { textResting[name] = Date.now() + 6 * 3600e3; continue; }
      break; // App Check, network, bad request…: another model won't help
    }
  }
  throw lastErr || new Error('AI failed');
}

const langLine = (lang) => `${LANGS[lang].label}${lang !== 'en' ? ` (${LANGS[lang].native} script)` : ''}`;

export const knowledgeFor = (p) => `PLACE: ${p.name}${p.alt ? ` (altitude ${p.alt} m)` : ''}
VERIFIED FACTS (the only facts you may state as true):
- ${p.facts.join('\n- ')}
${p.timeline?.length ? `TIMELINE:\n- ${p.timeline.map((t) => `${t.year}: ${t.text}`).join('\n- ')}\n` : ''}${p.folklore?.length ? `LOCAL TRADITIONS (popular beliefs, NOT verified; if used, say "people say" or "according to local tradition"):\n- ${p.folklore.join('\n- ')}\n` : ''}BACKGROUND STORY (verified):
${p.story}`;

const RULES = `Rules: Use ONLY the verified facts and background story given. Never invent dates, numbers, names, people or events.
Imagined sensory details (weather, sounds, smells, feelings) are allowed. If the narrator is a persona, do not give them a real name or claim to be a real person.
It will be read aloud: no headings, no lists, no emojis, no markdown. Short, natural spoken sentences.`;

// 1) AI story ─────────────────────────────────────────────────
export async function generateStory({ placeId, narrator, style, length, audience, lang }, onText) {
  const p = byId(placeId), n = NARRATORS[narrator], st = STYLES[style], ln = LENGTHS[length], au = AUDIENCES[audience];
  const prompt = `Write a spoken heritage story about ${p.name}, told in first person by ${n.desc}.
Style: ${st.how}. Audience: ${au.how}. Length: ${ln.words} words.
Write it in ${langLine(lang)}.
${RULES}

${knowledgeFor(p)}`;
  return run(prompt, { onText, maxTokens: ln.tokens });
}

// "What happened next?": continue the same story.
export async function continueStory({ placeId, narrator, style, audience, lang, story }, onText) {
  const p = byId(placeId), n = NARRATORS[narrator], st = STYLES[style], au = AUDIENCES[audience];
  const prompt = `Here is a spoken heritage story about ${p.name}, told by ${n.desc}:
"""${story}"""
Continue it with the next part (120-180 words), same narrator, same style (${st.how}), same audience (${au.how}), in ${langLine(lang)}.
Move to a new moment or another verified fact; do not repeat what was already said. Return only the continuation.
${RULES}

${knowledgeFor(p)}`;
  return run(prompt, { onText, maxTokens: 900 });
}

// 2) Context-aware guide chat / "Ask the character" ────────────
// history = [{ role: 'user'|'model', text }]
export async function chat({ placeId, lang, story, history, question, mode, narrator }, onText) {
  const p = byId(placeId);
  const all = PLACES.map((x) => `• ${x.name}: ${x.facts.join('; ')}`).join('\n');
  const who = mode === 'character' && NARRATORS[narrator]
    ? `You ARE the narrator of the story: ${NARRATORS[narrator].desc}. Stay in character, speak in first person, warmly. You are an imagined persona, not a real person: if asked, say so kindly.`
    : 'You are a friendly, knowledgeable guide for the Darjeeling Himalayan Railway (the toy train) and Darjeeling.';
  const system = `${who}
Answer in ${langLine(lang)}, in at most 90 words, unless asked to explain more.
Use ONLY the knowledge below. If something is not in it, say honestly that you don't know and suggest asking a local guide or the DHR museum at Ghum. Never make up facts.
If you mention a local tradition, say it is a tradition, not proven history.
"Explain simply" means: very simple words, like for a 10-year-old. "Tell me more" means: share more verified details related to the current story.

CURRENT PLACE:
${knowledgeFor(p)}

STORY THE VISITOR IS LISTENING TO:
"""${story || p.story}"""

OTHER PLACES ON THE LINE:
${all}`;
  const contents = [...history.slice(-8), { role: 'user', text: question }].map((m) => ({ role: m.role, parts: [{ type: 'text', text: m.text }] }));
  return run({ contents }, { onText, maxTokens: 600, system });
}

export function offlineAnswer(question, place) {
  const q = question.toLowerCase();
  if (/simpl|easy|explain/.test(q) && place) return `In short: ${place.story.split('. ').slice(0, 2).join('. ')}.`;
  if (/more|fact|interesting/.test(q) && place) return `Here are some facts about ${place.name}: ${place.facts.slice(0, 3).join('. ')}.`;
  let best = null, score = 0;
  for (const f of FAQ) { const s = f.q.filter((k) => q.includes(k)).length; if (s > score) { score = s; best = f; } }
  return best ? best.a : 'I can only answer basic questions offline. Try asking about the loops, zig-zags, Ghum, the steam engines, tea or Kanchenjunga.';
}

// 3) Translation ──────────────────────────────────────────────
export async function translateAll(text, fromLang) {
  const targets = Object.keys(LANGS).filter((l) => l !== fromLang);
  const prompt = `Translate the story below from ${LANGS[fromLang]?.label || 'its language'} into: ${targets.map((l) => `${l} = ${LANGS[l].label}`).join(', ')}.
Keep the speaker's voice and meaning. Keep place names recognisable. Natural spoken language, no notes.
Return ONLY JSON like {${targets.map((l) => `"${l}": "..."`).join(', ')}}.

STORY:
${text}`;
  // Room for every language at once (Devanagari/Bengali need more tokens than English); long stories get more.
  // Newer Gemini models also spend output tokens on hidden "thinking", so leave generous headroom
  // (only the tokens actually used are counted; a cut-off reply would be wasted entirely).
  const maxTokens = Math.min(32000, Math.max(16000, Math.ceil(text.length * 4)));
  const out = JSON.parse(stripFence(await run(prompt, { json: true, maxTokens, lite: true })));
  const result = { [fromLang]: text };
  for (const l of targets) if (typeof out[l] === 'string' && out[l].trim()) result[l] = out[l].trim();
  return result;
}

export async function translateOne(text, fromLang, toLang) {
  return run(`Translate this spoken story from ${LANGS[fromLang].label} into ${langLine(toLang)}. Keep place names recognisable and keep the same sentences in the same order. Return only the translation.\n\n${text}`, { maxTokens: Math.min(16000, Math.max(8000, Math.ceil(text.length * 3))), lite: true });
}

// 4) Voice recording → text + how the speaker sounds ─────────
// The voice profile comes from the SAME request as the transcript (no extra tokens worth mentioning).
// It is used to pick the closest natural AI voice for the translations (see voice.js).
const VOICE_JSON = `"voice": {"gender": "female" | "male" | "unknown", "age": "child" | "young" | "adult" | "elder", "pace": "slow" | "medium" | "fast", "tone": "at most 6 words describing how the voice sounds, e.g. warm, gentle and nostalgic"}`;

export async function transcribe(audio) {
  const prompt = `This is a recorded personal story about the Darjeeling Himalayan Railway or Darjeeling. The speaker may use English, Hindi, Nepali or Bengali, possibly mixed.
Transcribe it faithfully in the language spoken, using the correct script (Devanagari for Hindi/Nepali, Bengali script for Bengali). Remove only filler sounds like "umm".
Also describe how the speaker's voice sounds (not who they are).
Return ONLY JSON: {"lang": "en" | "hi" | "ne" | "bn", "text": "...", ${VOICE_JSON}} where lang is the main language spoken.`;
  const parts = [{ type: 'inlineData', inlineData: { mimeType: audio.mime.split(';')[0], data: audio.data } }, { type: 'text', text: prompt }];
  const out = JSON.parse(stripFence(await run(parts, { json: true, maxTokens: 4000 })));
  return { lang: LANGS[out.lang] ? out.lang : 'en', text: String(out.text || '').trim(), voice: cleanVoice(out.voice) };
}

// Only the voice profile (for a recording the visitor typed out themselves).
export async function detectVoice(audio) {
  const prompt = `Describe how the speaker's voice in this recording sounds (not who they are). Return ONLY JSON: {${VOICE_JSON}}`;
  const parts = [{ type: 'inlineData', inlineData: { mimeType: audio.mime.split(';')[0], data: audio.data } }, { type: 'text', text: prompt }];
  const out = JSON.parse(stripFence(await run(parts, { json: true, maxTokens: 200 })));
  return cleanVoice(out.voice);
}

const pick = (v, list, d) => (list.includes(v) ? v : d);
function cleanVoice(v) {
  if (!v || typeof v !== 'object') return null;
  return {
    gender: pick(v.gender, ['female', 'male', 'unknown'], 'unknown'),
    age: pick(v.age, ['child', 'young', 'adult', 'elder'], 'adult'),
    pace: pick(v.pace, ['slow', 'medium', 'fast'], 'medium'),
    tone: String(v.tone || '').toLowerCase().replace(/[^a-z ,-]/g, '').trim().slice(0, 60)
  };
}

// 5) Natural voice (Gemini text-to-speech) → WAV Blob ─────────
// Each voice model has its OWN free limit. When one says "too many requests" (429), we note how long it asked
// us to wait and try the next model; only when all are resting do we give up (error.quota, error.retryIn).
const ttsResting = {}; // model → time (ms) it can be used again
const retryDelayMs = (msg) => {
  const m = msg.match(/retry(?:Delay)?["']?\s*(?:in|:)?\s*["']?(\d+(?:\.\d+)?)\s*s/i);
  return m ? Math.ceil(Number(m[1]) * 1000) : 60000;
};
// Seconds until some voice model may be used again (0 = one is available now).
export function ttsRetryIn() {
  const now = Date.now();
  const waits = TTS_MODELS.map((m) => Math.max(0, (ttsResting[m] || 0) - now));
  return Math.ceil(Math.min(...waits) / 1000);
}

export async function naturalSpeech(text, { lang = 'en', voice = 'Kore', tone = '' } = {}) {
  if (!naturalVoiceAvailable()) throw new Error('Natural voice unavailable');
  const { getGenerativeModel } = fb.mod.ai;
  const order = (workingTts ? [workingTts, ...TTS_MODELS.filter((m) => m !== workingTts)] : TTS_MODELS)
    .filter((m) => (ttsResting[m] || 0) <= Date.now());
  if (!order.length) throw Object.assign(new Error('Natural voice limit reached for now'), { quota: true, retryIn: ttsRetryIn() });
  let lastErr, quotaHit = false;
  for (const name of order) {
    try {
      const model = getGenerativeModel(fb.ai, {
        model: name,
        // No languageCode: the voice models detect the language from the text, and they reject codes they
        // don't list (e.g. ne-NP), which made every non-English voice fail. The prompt names the language instead.
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } }
      });
      const native = lang !== 'en' ? ` (${LANGS[lang].native})` : '';
      const res = await model.generateContent(`Read the following aloud in ${LANGS[lang].label}${native}${tone ? `, as ${tone}` : ''}, at a relaxed storytelling pace, with natural ${LANGS[lang].label} pronunciation:\n\n${text}`);
      const r = res.response;
      const part = (r.inlineDataParts?.() || [])[0] || r.candidates?.[0]?.content?.parts?.find((x) => x.inlineData);
      if (!part?.inlineData?.data) throw new Error('No audio returned');
      workingTts = name;
      return pcmToWav(part.inlineData.data, part.inlineData.mimeType);
    } catch (e) {
      lastErr = e;
      const kind = ttsErrorKind(e);
      console.warn(`[voice] ${name}: ${kind} →`, String(e?.message || e).slice(0, 300));
      if (kind === 'limit') { ttsResting[name] = Date.now() + retryDelayMs(String(e?.message || e)); quotaHit = true; }
      // Model needs billing / isn't available to this project: skip it for this visit, try the next one.
      else if (kind === 'billing' || kind === 'unavailable') ttsResting[name] = Date.now() + 6 * 3600e3;
      else if (kind === 'appcheck') break; // every model will fail the same way
    }
  }
  if (TTS_MODELS.every((m) => (ttsResting[m] || 0) > Date.now() + 3600e3)) ttsBroken = true; // none usable today
  if (quotaHit) throw Object.assign(new Error('Natural voice limit reached for now'), { quota: true, retryIn: ttsRetryIn(), cause: lastErr });
  throw Object.assign(lastErr || new Error('TTS failed'), { kind: ttsErrorKind(lastErr) });
}

// Why a voice request failed, in plain words for the UI.
export function ttsErrorKind(e) {
  const m = String(e?.message || e || '');
  if (/app.?check|recaptcha|unauthenticated|401/i.test(m)) return 'appcheck';
  if (/429|quota|exhausted|rate.?limit|too many/i.test(m)) return 'limit';
  if (/billing|free tier|paid|requires.*plan/i.test(m)) return 'billing';
  if (/404|not.?found|not supported|unsupported|invalid.*model|403|permission/i.test(m)) return 'unavailable';
  if (/failed to fetch|networkerror|network error|offline|timed? ?out/i.test(m)) return 'network';
  return 'other';
}
// Short reason for any AI failure (text or voice), for messages like "couldn't translate (reason)".
export const aiReason = (e) => ({ appcheck: 'security check failed', limit: 'free AI limit reached, try again in a minute', billing: 'needs billing', unavailable: 'AI model unavailable', network: 'network problem' })[ttsErrorKind(e)] || 'AI error';
export const TTS_REASON = {
  appcheck: 'the site\'s security check (App Check) failed',
  limit: 'the free natural-voice limit is used up for now',
  billing: 'this voice model needs a billing account',
  unavailable: 'the voice model isn\'t available to this project',
  network: 'the network is unstable',
  other: 'the voice service had an error'
};

// Admin "voice check": ask each voice model to say one word and report what happened (1 request per model).
export async function checkVoices() {
  if (!aiAvailable()) return TTS_MODELS.map((m) => ({ model: m, ok: false, kind: 'other', detail: 'AI not available (offline or demo mode)' }));
  const { getGenerativeModel } = fb.mod.ai;
  const out = [];
  try { await run('Reply with the single word OK.', { maxTokens: 10 }); out.push({ model: `${workingModel} (text: stories, translations, guide)`, ok: true, kind: 'ok', detail: 'Working' }); }
  catch (e) { out.push({ model: 'Text models (stories, translations, guide)', ok: false, kind: ttsErrorKind(e), detail: String(e?.message || e).replace(/https?:\/\/\S+/g, '').slice(0, 260) }); }
  for (const name of TTS_MODELS) {
    try {
      const model = getGenerativeModel(fb.ai, { model: name, generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } } } });
      const r = (await model.generateContent('Say: Hi')).response;
      const ok = !!((r.inlineDataParts?.() || [])[0] || r.candidates?.[0]?.content?.parts?.find((x) => x.inlineData));
      out.push({ model: name, ok, kind: ok ? 'ok' : 'other', detail: ok ? 'Working' : 'No audio returned' });
      if (ok) {
        delete ttsResting[name]; ttsBroken = false;
        // Same model, a non-English line (the natural voice is used for Hindi, Nepali and Bengali too).
        try { const b = await naturalSpeech('नमस्ते, दार्जिलिंग में आपका स्वागत है।', { lang: 'hi', voice: 'Kore' }); out.push({ model: `${name} · Hindi`, ok: !!b?.size, kind: b?.size ? 'ok' : 'other', detail: b?.size ? 'Working' : 'No audio returned' }); }
        catch (e) { out.push({ model: `${name} · Hindi`, ok: false, kind: ttsErrorKind(e), detail: String(e?.message || e).replace(/https?:\/\/\S+/g, '').slice(0, 260) }); }
      }
    } catch (e) {
      out.push({ model: name, ok: false, kind: ttsErrorKind(e), detail: String(e?.message || e).replace(/https?:\/\/\S+/g, '').slice(0, 260) });
    }
  }
  return out;
}

// Gemini returns raw 16-bit PCM ("audio/L16;codec=pcm;rate=24000"): wrap it in a WAV header so browsers can play it.
function pcmToWav(b64, mime = '') {
  if (/wav|mpeg|mp3|ogg/i.test(mime)) return b64ToBlob(b64, mime);
  const rate = Number((mime.match(/rate=(\d+)/) || [])[1] || 24000);
  const pcm = b64ToBytes(b64);
  const buf = new ArrayBuffer(44 + pcm.length), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length, true);
  new Uint8Array(buf, 44).set(pcm);
  return new Blob([buf], { type: 'audio/wav' });
}
const b64ToBytes = (b64) => { const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; };
const b64ToBlob = (b64, mime) => new Blob([b64ToBytes(b64)], { type: mime });
const stripFence = (s) => s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
