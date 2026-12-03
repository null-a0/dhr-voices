// Community stories: what a visitor hears, and the story card UI.
import { byId } from './places.js';
import { getUser } from './firebase.js';
import { listStories, getAudio, getPhoto, toggleLike, myLikes } from './store.js';
import { player, splitSentences } from './player.js';
import { base64ToUrl } from './recorder.js';
import { esc, toast, I, ROLES, ago, langName, $$, initials } from './ui.js';
import { LANGS, NATURAL_VOICE } from './config.js';
import { naturalVoiceFor, queueVoices, matchVoice, storyAudioKey } from './voice.js';
import { fileUrl } from './files.js';

export async function safeStories() {
  try { return await listStories('approved'); } catch (e) { console.warn(e); return []; }
}

// The storyteller's real voice: Cloud Storage (new stories) or Firestore (older ones).
export async function recordingUrl(s) {
  if (s.audioPath) { const u = await fileUrl(s.audioPath); if (u) return u; }
  const a = await getAudio(s.id);
  return a && base64ToUrl(a.data, a.mime);
}
// The recording as { data: base64, mime } (for Gemini to analyse the voice).
export async function recordingData(s) {
  if (s.audioPath) {
    const u = await fileUrl(s.audioPath);
    if (u) {
      try {
        const b = await (await fetch(u)).blob(); // needs CORS on the bucket (README)
        const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(b); });
        return { data, mime: b.type || s.audioMime || 'audio/webm' };
      } catch (e) { console.warn('recording download (CORS?)', e); }
    }
  }
  return getAudio(s.id);
}

// Photo shared with a story → object URL (fetched once per session).
const photoUrls = new Map();
export function photoUrl(id) {
  if (!photoUrls.has(id)) {
    photoUrls.set(id, getPhoto(id).then((ph) => (ph ? base64ToUrl(ph.data, ph.mime) : null)).catch(() => { photoUrls.delete(id); return null; }));
  }
  return photoUrls.get(id);
}

const wantsNatural = () => { try { return NATURAL_VOICE && (localStorage.getItem('voiceMode') || 'natural') === 'natural'; } catch { return NATURAL_VOICE; } };

// The track a visitor hears for a community story in `lang`:
//  • the REAL recording when it's in that language;
//  • otherwise the translation, read by the natural AI voice closest to the storyteller's own voice
//    (made once, then cached on the device and online for everyone), with the phone voice as backup.
// { phone: true } forces the phone voice (works offline, costs nothing).
export function storyTrack(s, lang, opts = {}) {
  const t = buildStoryTrack(s, lang, opts);
  // The storyteller's photo (optional) is shown in the player while the story plays.
  if (s.hasPhoto) { t.image = () => photoUrl(s.id); t.imageAlt = `Photo shared by ${s.name}`; }
  return t;
}

function buildStoryTrack(s, lang, { phone = false } = {}) {
  const p = byId(s.placeId);
  const title = `${s.name} · ${p?.name || ''}`;
  if (s.hasAudio && s.lang === lang && !phone) return {
    key: s.id + ':real', kind: 'audio', title, subtitle: `Real voice · ${langName(s.lang)}`, getSrc: () => recordingUrl(s),
    onDone: wantsNatural() ? () => queueVoices(storyVoiceJobs(s)) : null // then the other languages, in the background
  };
  const translated = lang === s.lang ? s.text : s.translations?.[lang];
  const tLang = translated ? lang : s.lang, text = translated || s.text;
  const { voice, tone, matched } = matchVoice(s.voice);
  const natural = !phone && wantsNatural();
  const what = !translated ? `${langName(lang)} version not ready: playing ${langName(s.lang)}` : lang === s.lang ? `Read aloud · ${langName(lang)}` : `Translated · ${langName(lang)}`;
  return {
    key: `${s.id}:${lang}${phone ? ':phone' : ''}`, kind: 'speech', // = the data-key of the button that plays it sentences: splitSentences(text), lang: tLang, title,
    subtitle: natural ? `${what} · ${matched ? 'AI voice matched to the storyteller' : 'AI voice'}` : `${what} · phone voice`,
    natural: natural ? () => naturalVoiceFor(storyAudioKey(s.id, tLang, voice, tone, text), text, { lang: tLang, voice, tone }) : null,
    // When it ends: make + save the natural voice in the story's other languages, in the background.
    onDone: natural ? () => queueVoices(storyVoiceJobs(s)) : null
  };
}

// Natural-voice jobs for every language of a community story (not the one with the real recording).
function storyVoiceJobs(s) {
  const { voice, tone } = matchVoice(s.voice);
  return Object.keys(LANGS).filter((l) => !(s.hasAudio && l === s.lang)).map((l) => {
    const text = l === s.lang ? s.text : s.translations?.[l];
    return text && { ck: storyAudioKey(s.id, l, voice, tone, text), text, opts: { lang: l, voice, tone } };
  }).filter(Boolean);
}

// Admin: make and cache the matched-voice audio for every language now, so visitors never wait.
export async function prepareStoryVoices(s, onProgress = () => {}) {
  let ok = 0;
  for (const l of Object.keys(LANGS)) {
    if (s.hasAudio && l === s.lang) continue; // the real recording is used there
    const text = l === s.lang ? s.text : s.translations?.[l];
    if (!text) continue;
    onProgress(l);
    const { voice, tone } = matchVoice(s.voice);
    // On the free limit, naturalVoiceFor queues it: it is made and saved in the background as soon as allowed.
    try { if (await naturalVoiceFor(storyAudioKey(s.id, l, voice, tone, text), text, { lang: l, voice, tone })) ok++; } catch (e) { console.warn(e); }
  }
  return ok;
}

export function storyCard(s, lang, liked) {
  const p = byId(s.placeId);
  const showText = (lang !== s.lang && s.translations?.[lang]) || s.text;
  return `
  <article class="story" data-id="${esc(s.id)}">
    <header>
      <div class="who"><span class="avatar ${s.role === 'tea' ? 'tea' : s.role === 'worker' ? 'worker' : ''}" aria-hidden="true">${esc(initials(s.name))}</span><div><b>${esc(s.name)}</b><small>${esc(ROLES[s.role] || s.role)} at <a href="#/p/${esc(s.placeId)}">${esc(p?.name || s.placeId)}</a>, ${ago(s.createdAt)}</small></div></div>
      ${s.hasAudio ? '<span class="pill real">Real voice</span>' : '<span class="pill">Written</span>'}
    </header>
    ${s.hasPhoto ? `<img class="sphoto" data-photo="${esc(s.id)}" alt="Photo shared by ${esc(s.name)}" hidden>` : ''}
    <p class="excerpt">${esc(showText)}</p>
    <div class="row">
      ${s.hasAudio ? `<button class="btn small" data-act="real" data-key="${esc(s.id)}:real">${I.play} Original voice (${esc(langName(s.lang))})</button>` : ''}
      ${!(s.hasAudio && s.lang === lang) ? `<button class="btn small alt" data-act="tts" data-key="${esc(s.id)}:${lang}">${I.play} Listen in ${esc(langName(lang))}</button>` : ''}
      ${NATURAL_VOICE ? `<button class="link" data-act="phone" data-key="${esc(s.id)}:${lang}:phone" title="Read by your phone's own voice: works offline">Phone voice</button>` : ''}
      <button class="btn small ghost like ${liked ? 'on' : ''}" data-act="like" aria-pressed="${liked}" aria-label="Like">${I.heart} <span>${s.likes || 0}</span></button>
    </div>
  </article>`;
}

export function renderStories(el, stories, lang, empty) {
  const liked = myLikes();
  el.innerHTML = stories.length ? stories.map((s) => storyCard(s, lang, liked.has(s.id))).join('') : `<p class="muted">${esc(empty)}</p>`;
  // load photos lazily
  $$('img[data-photo]', el).forEach(async (img) => {
    const url = await photoUrl(img.dataset.photo); if (url) { img.src = url; img.hidden = false; }
  });
  el.onclick = async (e) => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const s = stories.find((x) => x.id === b.closest('.story').dataset.id); if (!s) return;
    if (b.dataset.act === 'real') player.play(storyTrack(s, s.lang));
    if (b.dataset.act === 'tts') player.play(storyTrack(s, lang));
    if (b.dataset.act === 'phone') player.play(storyTrack(s, lang, { phone: true }));
    if (b.dataset.act === 'like') {
      if (!getUser()) { toast('Sign in with Google to like stories.'); return; }
      b.disabled = true;
      try { const r = await toggleLike(s); s.likes = r.likes; b.classList.toggle('on', r.liked); b.setAttribute('aria-pressed', r.liked); b.querySelector('span').textContent = r.likes; }
      catch (err) { toast('Could not like: ' + (err.message || err)); }
      b.disabled = false;
    }
  };
}
