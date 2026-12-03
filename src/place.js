// THE PLACE PAGE: heritage story / AI story studio, synced transcript, natural voice,
// context-aware guide & "ask the narrator", sources, timeline, nearby, community voices.
import { LANGS, NARRATORS, STYLES, LENGTHS, AUDIENCES, NATURAL_VOICE, HERITAGE_VOICE } from './config.js';
import { STATIONS, PLACES, byId } from './places.js';
import { distanceKm } from './places-extra.js';
import { getHeritageTranslations, rememberHeritage, ttsCacheGet, getTargetLikes, toggleTargetLike } from './store.js';
import { getUser, isAdmin } from './firebase.js';
import { storyKey, getCloudStory, putCloudStory, addCloudTranslations, putAutoHeritage, getCloudAnswer, getCloudAnswers, putCloudAnswer } from './cloudcache.js';
import { aiAvailable, naturalVoiceAvailable, generateStory, continueStory, chat, offlineAnswer, translateAll, translateOne, aiReason, ttsErrorKind, TTS_REASON } from './ai.js';
import { naturalVoiceFor, queueVoices } from './voice.js';
import { player, splitSentences, hasVoice, ttsSupported } from './player.js';
import { safeStories, renderStories } from './community.js';
import { markVisited, markListened, toggleSaved, isSaved } from './journey.js';
import { $, $$, esc, toast, I, sign, langName, mins, shareLink } from './ui.js';
import { routeSVG, sightBanner } from './route.js';

const SUGGESTIONS = ['Explain this simply', 'Tell me more', 'Why was this railway built?', 'What was life like for railway workers?', 'Tell me an interesting fact'];
let S = null;          // state of the place page currently shown
let unsub = null;      // player subscription

const pref = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const setPref = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ── text for the current mode + language ─────────────────────
// TOKEN STRATEGY: a story is translated into ALL languages in ONE Gemini request, once, when it is
// created (or the first time anyone needs it). The result goes to the device AND the shared online
// cache, so playing or switching language later only reads the cache, for every visitor.
// Order everywhere: device cache → shared online cache → (only if nobody has it) Gemini.

const heritageInflight = new Map(); // placeId → its single "all languages" request
// Saved text of a heritage story in `lang` (no AI call), or null.
async function savedHeritage(p, lang) {
  const src = p.storyLang || 'en'; // community places may be described in Hindi, Nepali or Bengali
  if (lang === src) return p.story;
  if (p.translations?.[lang]) return p.translations[lang]; // made when the place was submitted
  const tr = await getHeritageTranslations(); // bundled JSON + admin's + visitors' shared translations
  return tr[p.id]?.[lang] || lsGet(`htr:${p.id}:${lang}`) || null;
}
// Translate a heritage story into every missing language in ONE request (shared with everyone).
function translateHeritage(p) {
  if (!heritageInflight.has(p.id)) {
    const src = p.storyLang || 'en';
    heritageInflight.set(p.id, (async () => {
      const tr = await getHeritageTranslations();
      const all = await translateAll(p.story, src); // every other language in one request
      const missing = {};
      for (const l of Object.keys(LANGS).filter((x) => x !== src)) {
        if (!all[l] || tr[p.id]?.[l]) continue;
        missing[l] = all[l]; lsSet(`htr:${p.id}:${l}`, all[l]); rememberHeritage(p.id, l, all[l]);
      }
      putAutoHeritage(p.id, missing); // shared with every visitor
    })().finally(() => heritageInflight.delete(p.id)));
  }
  return heritageInflight.get(p.id);
}
async function heritageText(p, lang) {
  const src = p.storyLang || 'en';
  const t = await savedHeritage(p, lang);
  if (t) return { text: t, lang };
  let why = 'offline';
  if (aiAvailable()) {
    const id = busy(`Translating the story into ${langName(lang)}… please wait.`, { lock: true });
    try { await translateHeritage(p); } catch (e) { console.warn('[translate] all languages failed', e); why = aiReason(e); }
    let out = lsGet(`htr:${p.id}:${lang}`);
    if (!out) {
      // Backup: just this one language (a smaller request), saved for everyone like the others.
      try {
        out = (await translateOne(p.story, src, lang)).trim();
        if (out) { lsSet(`htr:${p.id}:${lang}`, out); rememberHeritage(p.id, lang, out); putAutoHeritage(p.id, { [lang]: out }); }
      } catch (e) { console.warn('[translate] one language failed', e); why = aiReason(e); }
    }
    done(id);
    if (out) return { text: out, lang };
  }
  return { text: p.story, lang: src, note: why === 'offline'
    ? `${langName(lang)} version isn't ready yet (needs internet once): playing ${langName(src)}.`
    : `Couldn't translate into ${langName(lang)} right now (${why}): playing ${langName(src)}. Change the language again to retry.` };
}

const aiKeyFor = (placeId, o) => `ai:${placeId}:${o.narrator}:${o.style}:${o.length}:${o.audience}`;
const aiKey = (o) => aiKeyFor(S.p.id, o);
const saveAi = () => lsSet(aiKey(S.ai.opts), { baseLang: S.ai.baseLang, textByLang: S.ai.textByLang });

// One request translates an AI story into every language; it runs at most once per story.
const translating = new Map(); // story (place + options + text) → its translation job
const jobKey = (placeId, opts, base) => `${aiKeyFor(placeId, opts)}|${hash(base)}`;
function translateStoryAll(placeId, opts, baseLang, map, afterSaved = Promise.resolve()) {
  const base = map[baseLang], jk = jobKey(placeId, opts, base);
  if (translating.has(jk)) return translating.get(jk);
  const job = (async () => {
    if (!aiAvailable() || Object.keys(LANGS).every((l) => map[l])) return;
    const all = await translateAll(base, baseLang);
    if (map[baseLang] !== base) return;
    const added = {};
    for (const l of Object.keys(LANGS)) if (!map[l] && all[l]) map[l] = added[l] = all[l];
    lsSet(aiKeyFor(placeId, opts), { baseLang, textByLang: map });     // this device
    await afterSaved;                                                  // the story itself is online first
    await addCloudTranslations(storyKey(placeId, opts), base, added);  // every visitor
  })().catch((e) => console.warn('translations failed', e)).finally(() => translating.delete(jk));
  translating.set(jk, job);
  return job;
}
// Copy translations of the same story from another copy (device or online) into `map`.
function mergeSame(map, baseLang, src) {
  if (src?.textByLang?.[baseLang] !== map[baseLang]) return false;
  for (const [l, t] of Object.entries(src.textByLang)) if (!map[l]) map[l] = t;
  return true;
}

async function aiText(lang) {
  const a = S.ai, map = a.textByLang, baseLang = a.baseLang, base = map[baseLang];
  if (!base) return null;
  if (map[lang]) return { text: map[lang], lang };
  const placeId = S.p.id, opts = { ...a.opts };
  let why = aiAvailable() ? 'AI error' : 'offline';
  const id = busy(`Getting the ${langName(lang)} version… please wait.`, { lock: true });
  try {
    // 1) Translations started when the story was created: wait for them instead of asking again.
    const jk = jobKey(placeId, opts, base);
    if (translating.has(jk)) { await translating.get(jk); mergeSame(map, baseLang, lsGet(aiKeyFor(placeId, opts))); }
    // 2) Another visitor may have the translations already: fetch them, no AI needed.
    if (!map[lang] && mergeSame(map, baseLang, await getCloudStory(storyKey(placeId, opts)))) {
      lsSet(aiKeyFor(placeId, opts), { baseLang, textByLang: map });
    }
    // 3) Nobody has it: translate into all languages at once and share them.
    if (!map[lang]) await translateStoryAll(placeId, opts, baseLang, map);
    // 4) Backup: just this one language.
    if (!map[lang] && aiAvailable()) {
      try {
        map[lang] = (await translateOne(base, baseLang, lang)).trim();
        lsSet(aiKeyFor(placeId, opts), { baseLang, textByLang: map });
        addCloudTranslations(storyKey(placeId, opts), base, { [lang]: map[lang] });
      } catch (e) { console.warn('[translate] one language failed', e); why = aiReason(e); }
    }
  } finally { done(id); }
  if (map[lang]) return { text: map[lang], lang };
  return { text: base, lang: baseLang, note: `Couldn't translate into ${langName(lang)} right now (${why}): playing ${langName(baseLang)}. Change the language again to retry.` };
}

// ── natural voice audio: device cache → shared online cache → Gemini (see voice.js) ──
function voiceInfo() {
  const { text, lang } = S.current;
  const isAi = S.mode === 'ai';
  const n = NARRATORS[isAi ? S.ai.opts.narrator : 'historian'];
  const voice = isAi ? n.voice : HERITAGE_VOICE;
  const tone = isAi ? n.tone : 'a warm, clear heritage guide';
  const useNatural = NATURAL_VOICE && pref('voiceMode', 'natural') === 'natural';
  return { text, lang, isAi, n, voice, tone, useNatural, ck: `${voice}|${lang}|${hash(text)}` };
}

// ── the track the player plays ───────────────────────────────
function buildTrack() {
  const { text, lang, isAi, n, voice, tone, useNatural, ck } = voiceInfo();
  return {
    key: `${S.mode}:${S.p.id}:${lang}:${hash(text)}`,
    kind: 'speech', sentences: splitSentences(text), lang,
    rate: isAi ? n.rate : 1, pitch: isAi ? n.pitch : 1,
    title: isAi ? `${S.p.name} · ${n.label}` : S.p.name,
    subtitle: isAi ? `AI story · ${STYLES[S.ai.opts.style].label} · ${langName(lang)}` : `Heritage story · ${langName(lang)}`,
    natural: useNatural ? async () => {
      const cached = await ttsCacheGet(ck);
      if (cached) return cached;
      const id = busy('Preparing the natural AI voice… it starts in a moment.');
      try { return await naturalVoiceFor(ck, text, { lang, voice, tone }); } finally { done(id); }
    } : null,
    // When the narration ends: make + save the natural voice in the other 3 languages, in the background.
    onDone: useNatural ? ((p, mode, ai) => () => queueOtherLanguages(p, mode, ai, lang))(S.p, S.mode, { ...S.ai }) : null
  };
}

// Natural voice for the SAME story in every other language, made once and saved for everyone.
async function queueOtherLanguages(p, mode, ai, playedLang) {
  if (!naturalVoiceAvailable()) return;
  const isAi = mode === 'ai';
  const n = NARRATORS[isAi ? ai.opts.narrator : 'historian'];
  const voice = isAi ? n.voice : HERITAGE_VOICE, tone = isAi ? n.tone : 'a warm, clear heritage guide';
  const others = Object.keys(LANGS).filter((l) => l !== playedLang);
  let texts = {};
  if (isAi) {
    const base = ai.textByLang?.[ai.baseLang]; if (!base) return;
    if (others.some((l) => !ai.textByLang[l])) await translateStoryAll(p.id, ai.opts, ai.baseLang, ai.textByLang); // one request, if needed
    texts = ai.textByLang;
  } else {
    for (const l of others) texts[l] = await savedHeritage(p, l);
    if (others.some((l) => !texts[l]) && aiAvailable()) {
      try { await translateHeritage(p); } catch {}
      for (const l of others) texts[l] = texts[l] || await savedHeritage(p, l);
    }
  }
  queueVoices(others.filter((l) => texts[l]).map((l) => ({ ck: `${voice}|${l}|${hash(texts[l])}`, text: texts[l], opts: { lang: l, voice, tone } })));
}
const setStatus = (t) => { const el = $('#pstatus'); if (el) el.textContent = t; };

// ── "please wait" indicator ─────────────────────────────────
// busy(msg, {lock}) shows a spinner + elapsed time; lock disables Play until done(id).
let busySeq = 0, busyTimer = null;
function busy(msg, { lock = false, skip = false } = {}) {
  const id = ++busySeq;
  const el = $('#prep'); if (!el) return id;
  clearInterval(busyTimer);
  const t0 = Date.now();
  el.hidden = false; el.classList.remove('ok');
  $('#preptext').textContent = msg; $('#preptime').textContent = '';
  $('#prepskip').hidden = !skip;
  busyTimer = setInterval(() => { const s = Math.round((Date.now() - t0) / 1000); if ($('#preptime')) $('#preptime').textContent = s >= 2 ? `${s}s` : ''; }, 1000);
  setLocked(lock);
  return id;
}
function busyText(id, msg) { if (id === busySeq && $('#preptext')) $('#preptext').textContent = msg; }
function done(id, readyMsg = '') {
  if (id !== busySeq) return; // a newer step took over the indicator
  clearInterval(busyTimer);
  setLocked(false);
  const el = $('#prep'); if (!el) return;
  if (!readyMsg) { el.hidden = true; return; }
  el.hidden = false; el.classList.add('ok');
  $('#preptext').textContent = readyMsg; $('#preptime').textContent = ''; $('#prepskip').hidden = true;
}
const clearBusy = () => done(++busySeq);
function setLocked(on) {
  for (const s of ['#play', '#replay']) { const b = $(s); if (b) b.disabled = on; }
  const c = $('#cont'); if (c) c.disabled = on;
}

// After a story is written, fetch its natural voice right away so Play is instant (and cached).
async function prepareVoice(readyMsg) {
  if (!S?.current) return;
  const v = voiceInfo();
  const ready = readyMsg || 'Ready: tap ▶ to listen.';
  if (!v.useNatural || await ttsCacheGet(v.ck)) { done(busy(''), ready); return; }
  const id = busy(`Preparing the ${v.isAi ? v.n.label.toLowerCase() + '\'s' : 'narrator\'s'} voice… please wait before listening.`, { lock: true, skip: true });
  try {
    const blob = await naturalVoiceFor(v.ck, v.text, { lang: v.lang, voice: v.voice, tone: v.tone });
    done(id, blob ? ready : 'Ready: tap ▶ to listen (phone voice).');
  } catch (e) {
    console.warn('natural voice prepare failed', e);
    done(id, `Ready: tap ▶ to listen. The phone voice will read it, because ${TTS_REASON[e?.quota ? 'limit' : e?.kind || ttsErrorKind(e)] || TTS_REASON.other}.`);
  }
}

// ── page ─────────────────────────────────────────────────────
export async function placeView({ app, id, q, lang, isCurrent }) {
  const p = byId(id);
  if (!p) {
    app.innerHTML = String(id).startsWith('c-')
      ? '<section class="band"><h2>Loading this place…</h2><p class="note">If it doesn\'t appear, it may still be waiting for approval by our team.</p><a href="#/">Back to the route</a></section>'
      : '<section class="band"><h2>Place not found</h2><a href="#/">Back to the route</a></section>';
    return;
  }
  const savedOpts = lsGet('aiOpts') || { narrator: 'driver', style: 'cinematic', length: 'short', audience: 'tourists' };
  S = { p, lang, mode: 'heritage', current: null, ai: { opts: savedOpts, baseLang: lang, textByLang: {} }, chat: [], chatMode: 'guide', resume: null, isCurrent };
  const cachedAi = lsGet(aiKey(savedOpts)); if (cachedAi) Object.assign(S.ai, cachedAi);

  const idx = STATIONS.findIndex((s) => s.id === p.id);
  const next = STATIONS[idx + 1], prev = STATIONS[idx - 1];
  const nearby = PLACES.filter((x) => x.id !== p.id).map((x) => ({ x, d: distanceKm(p, x) })).filter((o) => o.d != null).sort((a, b) => a.d - b.d).slice(0, 4);
  const chip = (name, key, list, cur) => `<div class="opt"><span>${name}</span><div class="chips" role="radiogroup" aria-label="${name}">${Object.entries(list).map(([k, v]) => `<label class="chip"><input type="radio" name="${key}" value="${k}" ${k === cur ? 'checked' : ''}><span>${esc(v.label)}</span></label>`).join('')}</div></div>`;

  app.innerHTML = `
  ${q.has('qr') ? `<div class="scanned"><span>${q.has('auto') ? `Scanned: <b>${esc(p.name)}</b>. Playing its story now…` : `You scanned the QR code at <b>${esc(p.name)}</b>. Tap <b>Listen</b> to hear its story.`}</span> <a href="#/scan" class="again">Scan another</a></div>` : ''}
  <section class="band place-top">
    <div class="place-pic">${idx >= 0 ? routeSVG({ mode: 'strip', here: p.id }) + routeSVG({ mode: 'strip', here: p.id, narrow: true }) : sightBanner(p, true)}</div>
    <div class="place-id">
      ${sign(p, true)}
      <div class="facts-mini">
        ${p.km != null ? `<span>${I.pin} ${p.km} km from New Jalpaiguri</span>` : ''}
        ${idx >= 0 ? `<span>Stop ${idx + 1} of ${STATIONS.length} on the line</span>` : p.community ? '<span>Added by the community</span>' : '<span>Darjeeling sight</span>'}
      </div>
      <div class="row">
        <button id="share" class="btn small ghost">${I.share} Share</button>
        <button id="savep" class="btn small ghost ${isSaved('place:' + p.id) ? 'on' : ''}">${I.save} <span>${isSaved('place:' + p.id) ? 'Saved' : 'Save'}</span></button>
        ${isAdmin() ? `<a class="btn small ghost" href="#/qr?place=${p.id}">${I.scan} QR code</a>` : ''}
      </div>
    </div>

    <div class="studio panel">
      <div class="tabs" role="tablist">
        <button class="tab on" data-mode="heritage" role="tab">${p.community ? 'About this place' : 'Heritage story'}</button>
        ${p.community ? '' : `<button class="tab" data-mode="ai" role="tab">${I.spark} AI storyteller</button>`}
      </div>

      <div id="aiopts" class="aiopts" hidden>
        ${chip('Style', 'style', STYLES, savedOpts.style)}
        ${chip('Narrator', 'narrator', NARRATORS, savedOpts.narrator)}
        ${chip('Length', 'length', LENGTHS, savedOpts.length)}
        ${chip('For', 'audience', AUDIENCES, savedOpts.audience)}
        <div class="row"><button id="gen" class="btn">${I.spark} Create story</button><span class="note" id="genhint"></span></div>
      </div>

      <div class="controls">
        <button id="play" class="round big" aria-label="Play">${I.play}</button>
        <button id="replay" class="round ghost" aria-label="Replay from start" title="Replay">${I.replay}</button>
        <label class="mini">Speed <select id="speed">${[0.75, 1, 1.25, 1.5].map((r) => `<option value="${r}" ${r === player.state.speed ? 'selected' : ''}>${r}×</option>`).join('')}</select></label>
        ${NATURAL_VOICE ? `<label class="mini">Voice <select id="vmode"><option value="natural">Natural AI</option><option value="phone">Phone (offline)</option></select></label>` : ''}
        <span class="dur" id="dur"></span>
      </div>
      <div class="prog big"><i id="pprog"></i></div>
      <div id="prep" class="prep" role="status" aria-live="polite" hidden>
        <span class="spin" aria-hidden="true"></span><span id="preptext"></span><span id="preptime" class="t"></span>
        <button id="prepskip" class="link" hidden>Listen now with the phone voice</button>
      </div>
      <p id="pstatus" class="note" aria-live="polite"></p>
      <p id="label" class="pill ai" hidden>AI narration: an imagined voice based on verified history</p>
      <div id="transcript" class="transcript" aria-live="off"></div>
      <div class="row after">
        <button id="like" class="btn small ghost like" aria-pressed="false" aria-label="Like this story" hidden>${I.heart} <span>0</span></button>
        <button id="cont" class="btn small alt" hidden>${I.continue} What happened next?</button>
        <button id="saveai" class="btn small ghost" hidden>${I.save} Save this story</button>
        <button id="dl" class="btn small ghost" hidden>${I.download} Download audio</button>
      </div>

      ${p.community ? `<details class="sources" id="sources">
        <summary>About this information</summary>
        <p class="note" id="srcnote">This place was added by a member of the community together with their story. Our team reviewed it, but it is not independently verified. Know more about it? Add your story below.</p>
      </details>` : `<details class="sources" id="sources">
        <summary>Sources &amp; verified facts</summary>
        <p class="note" id="srcnote">This story uses only the verified facts below.</p>
        <ul class="facts">${p.facts.map((f) => `<li><span class="tag ok">Verified</span> ${esc(f)}</li>`).join('')}
          ${p.folklore.map((f) => `<li><span class="tag lore">Local tradition</span> ${esc(f)}</li>`).join('')}</ul>
        ${p.timeline.length ? `<h4>Timeline</h4><ol class="tl">${p.timeline.map((t) => `<li><b>${esc(t.year)}</b> ${esc(t.text)}</li>`).join('')}</ol>` : ''}
        <h4>Sources</h4><ul class="srcs">${p.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul>
      </details>`}
    </div>
  </section>

  <section class="band tint">
    <div class="panel guide">
      <div class="split"><h2>Ask about this story</h2>
        <div class="tabs small" role="tablist"><button class="tab on" data-cm="guide">Guide</button><button class="tab" data-cm="character" id="cmchar">Ask the narrator</button></div></div>
      <p class="sub" id="cmsub">The guide knows the story you're listening to. Ask anything; answers use only verified facts.</p>
      <div id="chat" class="chat" aria-live="polite"></div>
      <button id="resume" class="btn small" hidden>${I.play} Resume the story</button>
      <form id="ask" class="ask">
        <input id="q" placeholder="Ask a question…" autocomplete="off" aria-label="Your question">
        <button type="button" id="voiceq" class="round ghost" aria-label="Ask by voice" hidden>${I.mic}</button>
        <button class="btn">Ask</button>
      </form>
      <div class="chips" id="sugg">${SUGGESTIONS.map((s) => `<button class="chip-btn" data-q="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    </div>
  </section>

  <section class="band explore">
    <h2>Explore next</h2>
    <div class="grid nexts">
      ${next ? `<a class="nextcard lift" href="#/p/${next.id}"><small>Next on the line, ${(next.km - p.km).toFixed(1)} km${next.alt && p.alt ? ` and ${next.alt > p.alt ? '+' : ''}${next.alt - p.alt} m` : ''}</small><b>${esc(next.name)} →</b></a>` : ''}
      ${prev ? `<a class="nextcard lift" href="#/p/${prev.id}"><small>Previous stop</small><b>← ${esc(prev.name)}</b></a>` : ''}
      ${nearby.map((o) => `<a class="nextcard soft lift" href="#/p/${o.x.id}"><small>Nearby, ${o.d < 1 ? 'under 1' : 'about ' + o.d.toFixed(1)} km</small><b>${esc(o.x.name)}</b></a>`).join('')}
    </div>
  </section>

  <section class="band">
    <div class="split"><h2>Community voices at ${esc(p.name)}</h2><a class="btn" href="#/add?place=${p.id}">${I.mic} Add your story</a></div>
    <div id="pstories" class="stories"><p class="muted">Loading…</p></div>
  </section>`;

  // journey
  for (const b of markVisited(p.id)) toast(`Badge earned: ${b.name}!`);

  // ── story panel wiring ──
  const showMode = async (mode) => {
    S.mode = mode;
    $$('.studio .tab').forEach((t) => t.classList.toggle('on', t.dataset.mode === mode));
    $('#aiopts').hidden = mode !== 'ai';
    $('#label').hidden = mode !== 'ai';
    if (!p.community) $('#srcnote').textContent = mode === 'ai' ? 'Gemini wrote this story only from the verified facts below. Feelings, weather and sounds are imagined; facts are not.' : 'This story uses only the verified facts below.';
    await loadText();
  };
  $$('.studio .tab').forEach((t) => (t.onclick = () => showMode(t.dataset.mode)));
  $('#aiopts').onchange = (e) => {
    if (!e.target.name) return;
    S.ai.opts = { ...S.ai.opts, [e.target.name]: e.target.value }; lsSet('aiOpts', S.ai.opts);
    const c = lsGet(aiKey(S.ai.opts));
    S.ai.baseLang = c?.baseLang || S.lang; S.ai.textByLang = c?.textByLang || {}; S.ai.from = undefined;
    loadText();
  };
  $('#gen').onclick = () => createAi(false);
  $('#cont').onclick = () => createAi(true);
  $('#play').onclick = () => {
    const st = player.state;
    if (st.track?.key === trackKey() && (st.status === 'playing' || st.status === 'paused')) { player.toggle(); return; }
    playCurrent(S.startAt || 0); S.startAt = 0;
  };
  $('#like').onclick = async () => {
    const b = $('#like'), target = b.dataset.target;
    if (!target) return;
    if (!getUser()) { toast('Sign in with Google to like stories.'); return; }
    b.disabled = true;
    try { paintLike(await toggleTargetLike(target)); }
    catch (err) { toast('Could not like: ' + (err.message || err)); }
    b.disabled = false;
  };
  $('#prepskip').onclick = () => { // don't wait for the natural voice
    if (!S?.current) return;
    clearBusy();
    player.play({ ...buildTrack(), natural: null }, Math.max(0, S.startAt || 0)); S.startAt = 0;
    for (const b of markListened(S.p.id)) toast(`Badge earned: ${b.name}!`);
  };
  $('#replay').onclick = () => playCurrent(0);
  $('#speed').onchange = (e) => player.setSpeed(Number(e.target.value));
  if ($('#vmode')) { $('#vmode').value = pref('voiceMode', 'natural'); $('#vmode').onchange = (e) => { setPref('voiceMode', e.target.value); if (player.state.track?.key === trackKey()) playCurrent(player.state.sentence); }; }
  $('#transcript').onclick = (e) => {
    const s = e.target.closest('.s'); if (!s) return;
    const i = Number(s.dataset.i);
    if (player.state.track?.key === trackKey()) player.seek(i); else playCurrent(i);
  };
  $('#share').onclick = () => shareLink(p.name, `${location.origin}/#/p/${p.id}`);
  $('#savep').onclick = () => { const on = toggleSaved({ id: 'place:' + p.id, type: 'place', placeId: p.id, title: p.name }); $('#savep').classList.toggle('on', on); $('#savep span').textContent = on ? 'Saved' : 'Save'; toast(on ? 'Saved to My journey.' : 'Removed from My journey.'); };
  $('#saveai').onclick = () => {
    const o = S.ai.opts; const on = toggleSaved({ id: 'ai:' + hash(S.current.text), type: 'ai', placeId: p.id, title: `${p.name} · ${NARRATORS[o.narrator].label} · ${STYLES[o.style].label}`, text: S.current.text, lang: S.current.lang });
    toast(on ? 'Story saved to My journey: you can play it later, even offline.' : 'Removed from My journey.');
  };
  $('#dl').onclick = () => {
    const url = player.currentBlob(); if (!url) return toast('Play with the Natural AI voice first.');
    const a = document.createElement('a'); a.href = url; a.download = `${p.id}-${S.current.lang}.wav`; a.click();
  };

  // player → UI (highlight + progress)
  unsub?.(); unsub = player.on((st) => {
    if (!S || !document.getElementById('transcript')) return;
    const mine = st.track?.key === trackKey();
    $('#play').innerHTML = mine && st.status === 'loading' ? '<span class="spin-sm" aria-hidden="true"></span>' : mine && st.status === 'playing' ? I.pause : I.play;
    $('#play').setAttribute('aria-label', mine && st.status === 'loading' ? 'Loading the voice' : mine && st.status === 'playing' ? 'Pause' : 'Play');
    $('#pprog').style.width = (mine ? Math.round(st.progress * 100) : 0) + '%';
    $$('#transcript .s.now').forEach((x) => x.classList.remove('now'));
    if (mine && st.sentence >= 0) {
      const el = $(`#transcript .s[data-i="${st.sentence}"]`);
      if (el) { el.classList.add('now'); if (st.status === 'playing') el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    }
    if (mine && st.status === 'loading') setStatus('Loading…');
    else if (mine && st.notice) setStatus(st.notice);
    else if (mine && st.status === 'playing') setStatus(st.engine === 'natural' ? 'Natural AI voice' : st.engine === 'phone' ? 'Phone voice' : '');
    $('#dl').hidden = !(mine && st.engine === 'natural');
  });

  // ── chat wiring ──
  $$('.guide .tab').forEach((t) => (t.onclick = () => {
    S.chatMode = t.dataset.cm; $$('.guide .tab').forEach((x) => x.classList.toggle('on', x === t)); prefetchAnswers();
    const n = NARRATORS[S.mode === 'ai' ? S.ai.opts.narrator : 'historian'];
    $('#cmsub').textContent = S.chatMode === 'character' ? `Talk to the ${n.label.toLowerCase()} who narrates this story (an imagined persona who only knows verified history).` : 'The guide knows the story you\'re listening to. Ask anything; answers use only verified facts.';
  }));
  $('#ask').onsubmit = (e) => { e.preventDefault(); const v = $('#q').value; $('#q').value = ''; ask(v); };
  $('#sugg').onclick = (e) => { const b = e.target.closest('[data-q]'); if (!b) return; ask(b.dataset.q); };
  $('#resume').onclick = () => { const r = S.resume; S.resume = null; $('#resume').hidden = true; if (r) player.play(r.track, Math.max(0, r.sentence)); };
  setupVoiceQuestion();

  await showMode('heritage');
  if (q.has('auto')) { playCurrent(0); history.replaceState(null, '', `#/p/${p.id}?qr`); }

  const stories = (await safeStories()).filter((s) => s.placeId === p.id);
  if (!isCurrent()) return;
  renderStories($('#pstories'), stories, S.lang, `No community stories for ${p.name} yet. Do you have a memory of this place?`);
}

const trackKey = () => (S?.current ? `${S.mode}:${S.p.id}:${S.current.lang}:${hash(S.current.text)}` : '');

async function loadText() {
  const tEl = $('#transcript');
  clearBusy(); S.startAt = 0;
  if (S.mode === 'ai' && !S.ai.textByLang[S.ai.baseLang]) {
    // Not on this device: maybe another visitor already created it (shared online cache).
    const s0 = S, key = storyKey(S.p.id, S.ai.opts);
    const id = busy('Looking for this story in the shared library…', { lock: true });
    tEl.innerHTML = '<p class="muted">Looking for a saved story…</p>';
    const shared = await getCloudStory(key);
    done(id);
    if (S !== s0 || S.mode !== 'ai' || storyKey(S.p.id, S.ai.opts) !== key) return; // choices changed meanwhile: that change reloads
    if (shared && !S.ai.textByLang[S.ai.baseLang]) { S.ai.baseLang = shared.baseLang; S.ai.textByLang = shared.textByLang; S.ai.from = 'cloud'; saveAi(); }
  }
  if (S.mode === 'ai' && !S.ai.textByLang[S.ai.baseLang]) {
    S.current = null; setStatus('');
    tEl.innerHTML = `<p class="muted">Choose a style, narrator, length and audience, then tap <b>Create story</b>. ${aiAvailable() ? '' : 'AI is offline right now, so you\'ll get the heritage story instead.'}</p>`;
    $('#gen').innerHTML = `${I.spark} Create story`; refreshLike(); prefetchAnswers();
    $('#dur').textContent = ''; $('#cont').hidden = true; $('#saveai').hidden = true; $('#play').disabled = true; $('#replay').disabled = true;
    return;
  }
  $('#play').disabled = false; $('#replay').disabled = false;
  tEl.innerHTML = '<p class="muted">Loading…</p>';
  const r = S.mode === 'ai' ? await aiText(S.lang) : await heritageText(S.p, S.lang);
  if (!S || !document.getElementById('transcript')) return;
  S.current = r;
  renderTranscript();
  const notes = [];
  if (r.note) notes.push(r.note);
  if (pref('voiceMode', 'natural') !== 'natural' || !NATURAL_VOICE || !naturalVoiceAvailable()) {
    if (ttsSupported && !hasVoice(r.lang)) notes.push(r.lang === 'ne' ? 'No Nepali phone voice on this device: a Hindi voice will read it.' : `No ${langName(r.lang)} phone voice installed: install it in your phone's text-to-speech settings.`);
  }
  setStatus(notes.join(' '));
  $('#cont').hidden = S.mode !== 'ai'; $('#saveai').hidden = S.mode !== 'ai';
  if (S.mode === 'ai') {
    $('#gen').innerHTML = `${I.spark} Create new version`;
    const v = voiceInfo();
    const audioSaved = v.useNatural && await ttsCacheGet(v.ck);
    const where = S.ai.from === 'cloud' ? 'Shared story: a visitor already created this one, so nobody waits for the AI' : 'Saved story: it loads without generating again';
    if (S?.current === r) done(busy(''), `${where}${audioSaved ? ', and its voice plays instantly' : ''}.`);
  }
}

// ── ❤ likes: the heritage story of this place, or this exact AI story (any language) ──
const likeTarget = () => {
  if (!S?.current) return null;
  if (S.mode !== 'ai') return `heritage_${S.p.id}`;
  const base = S.ai.textByLang[S.ai.baseLang];
  return base ? `ai_${storyKey(S.p.id, S.ai.opts)}_${hash(base)}` : null;
};
function paintLike({ count, liked }) {
  const b = $('#like'); if (!b) return;
  b.classList.toggle('on', liked); b.setAttribute('aria-pressed', liked);
  b.querySelector('span').textContent = Math.max(0, count);
}
async function refreshLike() {
  const b = $('#like'); if (!b) return;
  const target = likeTarget();
  b.hidden = !target; b.dataset.target = target || '';
  if (!target) return;
  paintLike({ count: 0, liked: false });
  try { const r = await getTargetLikes(target); if (b.dataset.target === target) paintLike(r); } catch (e) { console.warn('likes', e); }
}

function renderTranscript() {
  const sents = splitSentences(S.current.text);
  $('#transcript').innerHTML = `<p lang="${S.current.lang}">${sents.map((s, i) => `<span class="s" data-i="${i}" tabindex="0">${esc(s)}</span>`).join(' ')}</p>`;
  $('#dur').textContent = mins(S.current.text);
  refreshLike(); prefetchAnswers();
}

function playCurrent(at = 0) {
  if (!S?.current) return;
  player.play(buildTrack(), Math.max(0, at || 0));
  for (const b of markListened(S.p.id)) toast(`Badge earned: ${b.name}!`);
}

async function createAi(cont) {
  const btn = cont ? $('#cont') : $('#gen');
  if (!aiAvailable()) {
    toast('AI is offline right now: playing the heritage story instead.');
    $$('.studio .tab')[0].click(); return;
  }
  btn.disabled = true; const label = btn.innerHTML; btn.textContent = cont ? 'Continuing…' : 'Writing your story…';
  player.stop();
  const o = { ...S.ai.opts, placeId: S.p.id, lang: S.lang };
  const s0 = S, forKey = aiKey(S.ai.opts), cloudKey = storyKey(S.p.id, S.ai.opts), cloudOpts = { ...S.ai.opts };
  const tEl = $('#transcript');
  const msg = cont ? 'Writing what happens next' : `The ${NARRATORS[o.narrator].label.toLowerCase()} is writing your story`;
  const id = busy(`${msg}… please wait before listening.`, { lock: true });
  const words = (t) => busyText(id, `${msg}… ${t.trim().split(/\s+/).length} words so far. Please wait before listening.`);
  $('#aiopts').inert = true; $$('.studio .tab').forEach((t) => (t.disabled = true));
  try {
    let text;
    if (cont) {
      const base = S.current.text;
      const live = document.createElement('p'); live.className = 'streaming'; tEl.append(live);
      const more = await continueStory({ ...o, lang: S.current.lang, story: base }, (t) => { live.textContent = t; words(t); });
      text = base + '\n\n' + more;
      s0.ai.baseLang = s0.current.lang; s0.ai.textByLang = { [s0.current.lang]: text };
    } else {
      tEl.innerHTML = '<p class="streaming"></p>';
      text = await generateStory(o, (t) => { const s = $('#transcript .streaming'); if (s) s.textContent = t; words(t); });
      s0.ai.baseLang = o.lang; s0.ai.textByLang = { [o.lang]: text };
    }
    // Saved on the device and shared online: the same choices load it again without generating, for everyone.
    const saved = { baseLang: s0.ai.baseLang, textByLang: s0.ai.textByLang };
    lsSet(forKey, saved); s0.ai.from = 'new';
    const shared = putCloudStory(cloudKey, s0.p.id, cloudOpts, saved);
    // Translate into every language now, in one request, in the background (listening doesn't wait).
    translateStoryAll(s0.p.id, cloudOpts, saved.baseLang, saved.textByLang, shared);
    if (S !== s0 || !document.getElementById('transcript')) return; // visitor left the page meanwhile
    S.current = { text, lang: S.ai.baseLang };
    renderTranscript();
    $('#cont').hidden = false; $('#saveai').hidden = false;
    // Continue from where the new part starts when Play is pressed.
    S.startAt = cont ? splitSentences(text).length - splitSentences(text.split('\n\n').pop()).length : 0;
    await prepareVoice(cont ? 'Ready: tap ▶ to hear what happened next.' : 'Your story is ready and shared online, so other visitors get it instantly: tap ▶ to listen.');
    $('#play').focus();
  } catch (e) {
    console.warn(e);
    done(id);
    if (S !== s0 || !document.getElementById('transcript')) return;
    const why = ttsErrorKind(e);
    toast(why === 'limit' ? 'The free AI limit is used up for now. Try again in a minute: the heritage story is always available.'
      : why === 'appcheck' ? 'The AI refused this request: the site\'s security check (App Check) failed. See Admin → Voice & AI check.'
      : 'The AI could not write the story right now. Try again in a minute: the heritage story is always available.', 6000);
    await loadText();
  } finally {
    if (S === s0 && document.getElementById('aiopts')) { $('#aiopts').inert = false; $$('.studio .tab').forEach((t) => (t.disabled = false)); }
    btn.disabled = false; btn.innerHTML = label;
    if ($('#gen') && S?.current) $('#gen').innerHTML = `${I.spark} Create new version`;
  }
}

// ── chat ─────────────────────────────────────────────────────
// Answers to these are cached (device + online), per place, story, language, guide/narrator.
const norm = (q) => q.toLowerCase().replace(/[\s?.!।]+$/u, '').trim();
const suggestionIndex = (q) => SUGGESTIONS.findIndex((s) => norm(s) === norm(q));
const answerPrefix = () => {
  const who = S.chatMode === 'character' ? (S.mode === 'ai' ? S.ai.opts.narrator : 'historian') : 'guide';
  return [S.p.id, S.chatMode, who, S.lang, ''].join('_');
};
function answerKey(i) {
  const aiBase = S.mode === 'ai' && S.current ? S.ai.textByLang[S.ai.baseLang] : null;
  return `${answerPrefix()}q${i}_${hash(aiBase || S.p.story)}`;
}

// Fetch every saved answer for this place/mode/language in one request, before anyone taps,
// so a suggested question answers instantly. (Reads only: nothing is generated here.)
const answerFetches = new Map(); // prefix → Promise<{ key: answer }>
function prefetchAnswers() {
  if (!S || answerFetches.has(answerPrefix())) return;
  const prefix = answerPrefix();
  const job = getCloudAnswers(prefix).then((m) => { for (const [k, v] of Object.entries(m)) lsSet('ga:' + k, v); return m; });
  answerFetches.set(prefix, job);
  job.then((m) => { if (!Object.keys(m).length) setTimeout(() => answerFetches.delete(prefix), 60000); }); // re-check later if empty
}
async function savedAnswer(key) {
  const local = lsGet('ga:' + key);
  if (local) return local;
  const job = answerFetches.get(answerPrefix());
  if (job) { const m = await job; if (m[key]) return m[key]; if (Object.keys(m).length) return null; }
  return getCloudAnswer(key);
}

// "Thinking" indicator inside a chat bubble: animated dots + what's happening + seconds.
function thinking(p, label) {
  const t0 = Date.now();
  p.classList.add('typing');
  p.innerHTML = '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="tl"></span><span class="tsec"></span>';
  const set = (l) => { const el = p.querySelector('.tl'); if (el) el.textContent = l; };
  set(label);
  const timer = setInterval(() => { const el = p.querySelector('.tsec'); const s = Math.round((Date.now() - t0) / 1000); if (el) el.textContent = s >= 3 ? ` ${s}s` : ''; }, 1000);
  return { set, stop: () => { clearInterval(timer); p.classList.remove('typing'); } };
}
function addMsg(who, text) {
  const d = document.createElement('div'); d.className = 'msg ' + who;
  const p = document.createElement('p'); p.textContent = text; d.append(p);
  if (who === 'bot') {
    const b = document.createElement('button'); b.className = 'link'; b.innerHTML = `${I.speaker} Listen`;
    b.onclick = () => (b.dataset.key = 'ans:' + hash(p.textContent)) && player.play({ key: 'ans:' + hash(p.textContent), kind: 'speech', sentences: splitSentences(p.textContent), lang: S.current?.lang || S.lang, title: 'Answer', subtitle: S.chatMode === 'character' ? 'Narrator' : 'Guide' });
    d.append(b);
  }
  $('#chat').append(d); $('#chat').scrollTop = $('#chat').scrollHeight;
  return p;
}

async function ask(question) {
  question = question.trim(); if (!question) return;
  if (/what happened next/i.test(question) && S.mode === 'ai' && S.current) return createAi(true);
  // Voice interruption: pause the story, answer, then offer to resume.
  const st = player.state;
  if (st.status === 'playing' && st.track?.key === trackKey()) { S.resume = { track: st.track, sentence: st.sentence }; player.pause(); }
  addMsg('me', question);
  const a = addMsg('bot', '');
  const listen = a.parentElement.querySelector('button'); if (listen) listen.hidden = true;
  const busyAsk = (on) => { $$('#sugg .chip-btn, #ask button').forEach((b) => (b.disabled = on)); };
  busyAsk(true);
  const ctx = { placeId: S.p.id, lang: S.lang, story: S.current?.text, history: S.chat, question, mode: S.chatMode, narrator: S.mode === 'ai' ? S.ai.opts.narrator : 'historian' };
  const who = S.chatMode === 'character' ? 'The narrator' : 'The guide';
  let answer;
  // Suggested questions: answered without the chat history, so one answer fits everyone → cached.
  const qi = suggestionIndex(question);
  const key = qi >= 0 ? answerKey(qi) : null;
  const ind = thinking(a, key ? 'Looking for a saved answer…' : `${who} is thinking…`);
  $('#chat').scrollTop = $('#chat').scrollHeight;
  if (key) {
    answer = await savedAnswer(key); // this device → shared online (usually already prefetched)
    if (answer) lsSet('ga:' + key, answer);
  }
  if (!answer && aiAvailable()) {
    ind.set(`${who} is thinking…`);
    try {
      let first = true;
      answer = await chat(key ? { ...ctx, history: [] } : ctx, (t) => {
        if (first) { ind.stop(); first = false; }
        a.textContent = t; $('#chat').scrollTop = $('#chat').scrollHeight;
      });
      if (key && answer) { lsSet('ga:' + key, answer); putCloudAnswer(key, answer); } // saved for every visitor
    } catch (e) { console.warn(e); }
  }
  ind.stop(); busyAsk(false); if (listen) listen.hidden = false;
  if (!answer) answer = offlineAnswer(question, S.p) + (aiAvailable() ? '' : ' (Offline answer.)');
  a.textContent = answer;
  S.chat.push({ role: 'user', text: question }, { role: 'model', text: answer });
  if (S.resume) $('#resume').hidden = false;
}

function setupVoiceQuestion() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;
  const b = $('#voiceq'); b.hidden = false;
  let rec = null;
  b.onclick = () => {
    if (rec) { rec.stop(); return; }
    rec = new SR(); rec.lang = LANGS[S.lang].code; rec.interimResults = true; rec.maxAlternatives = 1;
    b.classList.add('live');
    rec.onresult = (e) => { const t = [...e.results].map((r) => r[0].transcript).join(' '); $('#q').value = t; if (e.results[e.results.length - 1].isFinal) { $('#q').value = ''; ask(t); } };
    rec.onerror = (e) => toast(e.error === 'not-allowed' ? 'Microphone permission blocked.' : 'Could not hear you. Try typing instead.');
    rec.onend = () => { b.classList.remove('live'); rec = null; };
    rec.start();
  };
}

// Called when the visitor switches language: keep playing from the same point in the new language.
export async function placeLangChange(lang) {
  if (!S || !document.getElementById('transcript')) return false;
  const st = player.state;
  const wasPlaying = st.track?.key === trackKey() && st.status === 'playing';
  const frac = wasPlaying ? player.position() : 0;
  S.lang = lang;
  if (wasPlaying) player.pause();
  setStatus(`Switching to ${langName(lang)}…`);
  await loadText();
  const stories = (await safeStories()).filter((s) => s.placeId === S.p.id);
  if ($('#pstories')) renderStories($('#pstories'), stories, lang, `No community stories for ${S.p.name} yet.`);
  if (wasPlaying && S.current) {
    const n = splitSentences(S.current.text).length;
    playCurrent(Math.min(n - 1, Math.round(frac * n)));
    toast(`Continuing in ${langName(lang)}.`);
  }
  return true;
}
