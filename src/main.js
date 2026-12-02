import './style.css';
import { LANGS, DEMO_MODE, MAX_RECORD_SECONDS, SITE_URL } from './config.js';
import { STATIONS, SITES, PLACES, COMMUNITY_PLACES, allPlaces, byId } from './places.js';
import { DHR_TIMELINE, distanceKm } from './places-extra.js';
import { initFirebase, getUser, isAdmin, onUser, signIn, signOut } from './firebase.js';
import { listStories, getAudio, getPhoto, addStory, updateStory, deleteStory, getHeritageTranslations, saveHeritageTranslation, loadCommunityPlaces, addPlace, listPlacesAdmin, updatePlace } from './store.js';
import { aiAvailable, translateAll, transcribe, detectVoice, checkVoices, TTS_REASON } from './ai.js';
import { player, splitSentences } from './player.js';
import { canRecord, startRecording, base64ToUrl } from './recorder.js';
import { canScan, startScanner, scanImageFile, placeFromText, foreignHost } from './scanner.js';
import { safeStories, renderStories, storyTrack, prepareStoryVoices, recordingUrl, recordingData } from './community.js';
import { matchVoice, hash } from './voice.js';

const voiceLabel = (v) => v
  ? `Storyteller's voice: ${v.gender}, ${v.age}, ${v.pace} pace${v.tone ? `, ${v.tone}` : ''} → translations read by AI voice "${matchVoice(v).voice}".`
  : 'Storyteller\'s voice not analysed yet: "Prepare matched voices" will detect it.';
import { placeView, placeLangChange } from './place.js';
import { journey, earned, storyOfTheDay, removeSaved } from './journey.js';
import { $, $$, esc, toast, I, sign, langName, ROLES, ago, resizePhoto } from './ui.js';
import QRCode from 'qrcode';

const app = $('#app');

// Language the visitor wants to LISTEN in (narration + story text). The app's buttons stay in English.
let listenLang = localStorage.getItem('listenLang') || 'en';
async function setListenLang(l) {
  listenLang = l; localStorage.setItem('listenLang', l); $('#lang').value = l;
  if (parse().parts[0] === 'p' && (await placeLangChange(l))) return; // keep the story playing in the new language
  route({ keepScroll: true });
}

// Text size (accessibility)
const SIZES = [1, 1.15, 1.3];
let sizeIdx = Number(localStorage.getItem('textSize') || 0);
const applySize = () => { document.documentElement.style.fontSize = SIZES[sizeIdx] * 100 + '%'; document.body.style.fontSize = SIZES[sizeIdx] * 16 + 'px'; };

// ── shell: header, player bar ────────────────────────────────
function shell() {
  document.body.insertAdjacentHTML('afterbegin', `
  <a class="skip" href="#app">Skip to content</a>
  <header class="top">
    <a class="brand" href="#/" aria-label="Home">
      <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M2 32 L14 14 L20 22 L26 10 L38 32Z" fill="currentColor" opacity=".35"/><rect x="8" y="24" width="20" height="8" rx="2" fill="currentColor"/><rect x="11" y="18" width="8" height="7" rx="1" fill="currentColor"/><circle cx="13" cy="34" r="2.5" fill="currentColor"/><circle cx="23" cy="34" r="2.5" fill="currentColor"/></svg>
      <span>Voices of the<br><b>Himalayan Railway</b></span>
    </a>
    <nav class="nav scroll" aria-label="Main">
      <a href="#/scan" class="scan-link">${I.scan} Scan QR</a><a href="#/">Route</a><a href="#/stories">Stories</a><a href="#/journey">My journey</a><a href="#/add">Add story</a><a href="#/qr" id="nav-qr" hidden>QR codes</a><a href="#/admin" id="nav-admin" hidden>Admin</a>
    </nav>
    <div class="tools">
      <label class="lang"><span>Listen in</span>
        <select id="lang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v.native}</option>`).join('')}</select>
      </label>
      <button id="tsize" class="btn ghost small" aria-label="Change text size" title="Text size">A<small>A</small></button>
      <span id="net" class="pill warn" hidden>Offline · backups on</span>
      <button id="auth" class="btn ghost small">Sign in</button>
    </div>
  </header>
  ${DEMO_MODE ? '<div class="demo">Demo mode: Firebase isn\'t connected yet, so stories are saved on this device only and the AI uses offline backups. See README to connect.</div>' : ''}`);
  document.body.insertAdjacentHTML('beforeend', `
  <div id="bar" class="bar" hidden>
    <div id="nowpic" class="nowpic" hidden>
      <figure><img alt=""><figcaption><b id="nowpic-title"></b><span id="nowpic-line" aria-live="off"></span></figcaption></figure>
      <button id="nowpic-min" class="round ghost" aria-label="Hide photo" title="Hide photo">✕</button>
    </div>
    <div class="bar-in">
      <button id="bar-img" class="bar-img" aria-label="Show photo" title="Show photo" hidden><img alt=""></button>
      <button id="bar-toggle" class="round" aria-label="Play or pause">${I.play}</button>
      <div class="bar-text"><b id="bar-title"></b><small id="bar-sub"></small><div class="prog"><i id="bar-prog"></i></div></div>
      <button id="bar-next" class="round ghost" aria-label="Next" hidden>${I.next}</button>
      <button id="bar-stop" class="round ghost" aria-label="Stop">${I.stop}</button>
    </div>
  </div>
  <div id="toast" class="toast" role="status" hidden></div>`);
  $('#lang').value = listenLang;
  $('#lang').onchange = (e) => setListenLang(e.target.value);
  applySize();
  $('#tsize').onclick = () => { sizeIdx = (sizeIdx + 1) % SIZES.length; localStorage.setItem('textSize', sizeIdx); applySize(); toast(`Text size ${Math.round(SIZES[sizeIdx] * 100)}%`); };
  $('#auth').onclick = async () => { try { getUser() ? await signOut() : await signIn(); } catch (e) { toast('Sign-in failed: ' + (e.message || e)); } };
  $('#bar-toggle').onclick = () => player.toggle();
  $('#bar-stop').onclick = () => player.stop();
  $('#bar-next').onclick = () => player.next();
  const net = () => ($('#net').hidden = navigator.onLine);
  addEventListener('online', net); addEventListener('offline', net); net();
  let lastUid;
  onUser((u) => {
    $('#auth').textContent = u ? 'Sign out' : 'Sign in';
    $('#auth').title = u ? `Signed in as ${u.email}` : 'Sign in with Google (only needed to add or like stories)';
    $('#nav-admin').hidden = !isAdmin(); $('#nav-qr').hidden = !isAdmin();
    const uid = u?.uid || null;
    if (uid !== lastUid) { lastUid = uid; const v = parse().parts[0]; if (['add', 'admin', 'stories', 'qr', 'p', undefined].includes(v)) route({ keepScroll: true }); }
  });
  // Photo shared with the story: shown big while it plays; ✕ shrinks it to the thumbnail in the bar.
  let picTrack = null, picOpen = false;
  const showPic = (open) => { picOpen = open; $('#nowpic').hidden = !open; $('#bar-img').hidden = open || !$('#bar-img img').getAttribute('src'); };
  $('#nowpic-min').onclick = () => showPic(false);
  $('#bar-img').onclick = () => showPic(true);
  const loadPic = async (track) => {
    $('#nowpic').hidden = true; $('#bar-img').hidden = true; $('#bar-img img').removeAttribute('src');
    if (!track?.image) return;
    const url = await track.image().catch(() => null);
    if (!url || player.state.track !== track) return;
    for (const img of [$('#nowpic img'), $('#bar-img img')]) { img.src = url; img.alt = track.imageAlt || 'Photo shared with this story'; }
    $('#nowpic-title').textContent = track.title;
    showPic(true);
  };
  player.on((s) => {
    $('#bar').hidden = !s.track;
    if (s.track !== picTrack) { picTrack = s.track; loadPic(s.track); }
    if (!s.track) return;
    if (picOpen) $('#nowpic-line').textContent = s.track.sentences?.[s.sentence] || s.track.subtitle || '';
    $('#bar-title').textContent = s.track.title;
    $('#bar-sub').textContent = s.status === 'error' ? s.error : s.status === 'loading' ? (s.track?.natural ? 'Preparing the natural voice… please wait' : 'Loading…') : `${s.track.subtitle || ''}${s.engine === 'natural' ? ' · natural AI voice' : ''}`;
    $('#bar-prog').style.width = Math.round(s.progress * 100) + '%';
    const loading = s.status === 'loading';
    $('#bar-toggle').innerHTML = loading ? '<span class="spin-sm" aria-hidden="true"></span>' : s.status === 'playing' ? I.pause : I.play;
    $('#bar-toggle').setAttribute('aria-label', loading ? 'Loading the voice' : 'Play or pause');
    $('#bar').classList.toggle('loading', loading);
    $('#bar-next').hidden = !(s.queue.length && s.qIndex < s.queue.length - 1);
    // The button that started this voice shows a spinner while it loads, a ring while it plays.
    $$('[data-playing], [data-loading]').forEach((b) => { b.removeAttribute('data-playing'); b.removeAttribute('data-loading'); b.removeAttribute('aria-busy'); });
    if (s.track.key && (loading || s.status === 'playing')) {
      $$(`[data-key="${CSS.escape(s.track.key)}"]`).forEach((b) => { b.setAttribute(loading ? 'data-loading' : 'data-playing', ''); if (loading) b.setAttribute('aria-busy', 'true'); });
    }
  });
}

// ── router ───────────────────────────────────────────────────
function parse() {
  const [path, qs] = location.hash.replace(/^#/, '').split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(qs || '') };
}
let routeToken = 0;
let scanner = null; // live camera, stopped whenever the page changes
async function route(opts = {}) {
  const { parts, q } = parse();
  const token = ++routeToken;
  if (scanner) { scanner.stop(); scanner = null; }
  $$('.nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + (parts[0] || '') || (a.getAttribute('href') === '#/' && parts[0] === 'p')));
  const isCurrent = () => token === routeToken;
  try {
    if (parts[0] === 'p') await placeView({ app, id: parts[1], q, lang: listenLang, isCurrent });
    else await ({ scan: scanView, stories: storiesView, journey: journeyView, add: addView, admin: adminView, qr: qrView }[parts[0]] || homeView)(parts, q, token);
  } catch (e) { console.error(e); app.innerHTML = `<section class="band"><h2>Something went wrong</h2><p>${esc(e.message)}</p></section>`; }
  if (isCurrent() && !opts.keepScroll) window.scrollTo(0, 0);
}
addEventListener('hashchange', () => route());

// ── HOME ─────────────────────────────────────────────────────
function profileSVG() {
  const W = 1000, H = 330, x = (km) => 40 + (km / 87.5) * 850, y = (alt) => 290 - (alt / 2300) * 240;
  const pts = STATIONS.map((s, i) => ({ ...s, X: x(s.km), Y: y(s.alt ?? (STATIONS[i - 1].alt + STATIONS[i + 1].alt) / 2) }));
  const line = pts.map((p) => `${p.X.toFixed(1)},${p.Y.toFixed(1)}`).join(' ');
  return `<svg class="profile" viewBox="0 0 ${W} ${H}" role="img" aria-label="Altitude profile of the toy train route from New Jalpaiguri at 146 metres to Ghum at 2,258 metres">
    <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#sky)"/>
    <path d="M560 170 L700 40 L742 78 L790 22 L860 96 L930 60 L1000 120 L1000 330 L560 330Z" fill="var(--far)"/>
    <path d="M700 40 L742 78 L722 74 L708 58 Z M790 22 L828 62 L806 56 L792 40Z" fill="#fff" opacity=".9"/>
    <path d="M0 300 L120 290 L260 240 L420 170 L560 120 L700 92 L820 70 L1000 90 L1000 330 L0 330Z" fill="var(--mid)"/>
    <path d="M0 318 L200 305 L380 260 L560 210 L760 180 L1000 200 L1000 330 L0 330Z" fill="var(--near)"/>
    <polyline points="${line}" fill="none" stroke="var(--track)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${line}" fill="none" stroke="var(--sign)" stroke-width="1.5" stroke-dasharray="2 6"/>
    ${pts.map((p, i) => `<a href="#/p/${p.id}" class="stop"><title>${esc(p.name)}${p.alt ? ' · ' + p.alt + ' m' : ''}</title>
      <circle cx="${p.X}" cy="${p.Y}" r="${p.id === 'ghum' ? 9 : 6.5}" fill="var(--sign)" stroke="var(--track)" stroke-width="3"/>
      <text x="${p.X + 4}" y="${p.Y - 14}" transform="rotate(-38 ${p.X + 4} ${p.Y - 14})">${esc(p.name)}</text></a>`).join('')}
    <g transform="translate(${(pts[10].X + pts[11].X) / 2 - 16} ${(pts[10].Y + pts[11].Y) / 2 - 24}) rotate(-12 16 12)"><g class="train"><rect x="0" y="6" width="30" height="13" rx="3" fill="var(--loco)"/><rect x="4" y="0" width="11" height="9" rx="2" fill="var(--loco)"/><rect x="22" y="1" width="4" height="7" fill="var(--loco)"/><circle cx="7" cy="21" r="3" fill="var(--track)"/><circle cx="22" cy="21" r="3" fill="var(--track)"/></g></g>
    <text x="30" y="40" class="ann big">Climbing 2,100 m in 87 km</text><text x="30" y="62" class="ann">Ghum, 2,258 m: India's highest railway station. Tap any station.</text>
    <text x="54" y="318" class="ann">New Jalpaiguri · 146 m</text>
  </svg>`;
}


// ── Sight cards: a coloured banner with a small line drawing of each place ──
const ART = {
  mountain: '<path d="M1 21 8.5 8l4 6.5L16 10l7 11z"/><path d="M6.6 11.3 8.5 13l1.6-1.6"/><circle cx="18" cy="5" r="2"/>',
  temple: '<path d="M3 21h18M5 21V11h14v10M2 11l10-7 10 7M10 21v-5h4v5M12 4V1"/>',
  stupa: '<path d="M3 21h18M5 21v-3h14v3M7 18a5 5 0 0 1 10 0M12 7v6M10 7h4M12 7V2"/>',
  climb: '<path d="M1 21 9 7l8 14M9 7V2l6 2-6 2M14 21l3-6 6 6"/>',
  paw: '<circle cx="6" cy="10" r="2"/><circle cx="10" cy="5.5" r="2"/><circle cx="14" cy="5.5" r="2"/><circle cx="18" cy="10" r="2"/><path d="M7.5 18c0-3.5 2-6 4.5-6s4.5 2.5 4.5 6c0 2-2 3-4.5 3s-4.5-1-4.5-3z"/>',
  tea: '<path d="M4 20C4 10 10 3 21 3c0 11-7 17-17 17zM4 20 14 10"/>',
  lamp: '<path d="M12 6v15M8 21h8M8 3h8l-1.5 3h-5zM5 12h14"/>',
  ropeway: '<path d="M1 4l22 5M8 5.6V10M5 10h6v6H5zM16 7.6V12M13 12h6v6h-6z"/>',
  flower: '<circle cx="12" cy="8" r="2.5"/><path d="M12 3.5v2M12 10.5v2M7.5 8h2M14.5 8h2M12 12.5V21M12 17c-3 0-5-1.6-5-4 3 0 5 1.6 5 4zM12 19c2.5 0 4.5-1.4 4.5-3.5-2.5 0-4.5 1.4-4.5 3.5z"/>',
  falls: '<path d="M3 4h18M8 4c0 6-1.5 10-1.5 15M12 4v15M16 4c0 6 1.5 10 1.5 15M2 21c2-1.5 4-1.5 5 0s3 1.5 5 0 4-1.5 5 0 3 1.5 5 0"/>',
  pin: '<path d="M12 22s-7-6.6-7-12.5a7 7 0 0 1 14 0C19 15.4 12 22 12 22z"/><circle cx="12" cy="9.5" r="2.5"/>'
};
const SIGHT_STYLE = { // art + hue of the banner
  'tiger-hill': ['mountain', 25], 'ghum-monastery': ['temple', 0], 'peace-pagoda': ['stupa', 45],
  hmi: ['climb', 205], zoo: ['paw', 95], 'happy-valley': ['tea', 140], chowrasta: ['lamp', 265],
  'observatory-hill': ['temple', 320], ropeway: ['ropeway', 190], 'botanical-garden': ['flower', 160], 'rock-garden': ['falls', 180]
};
function siteCard(p, visited, story) {
  const [art, hue] = SIGHT_STYLE[p.id] || ['pin', (hash(p.id).charCodeAt(0) * 37) % 360];
  const first = String(story || '').split(/(?<=[.!?।])\s/)[0];
  const mins = Math.max(1, Math.round(String(story || '').split(/\s+/).length / 140));
  return `<a class="site ${visited ? 'done' : ''}" href="#/p/${esc(p.id)}" style="--h:${hue}">
    <div class="site-art" aria-hidden="true">
      <svg viewBox="0 0 24 24">${ART[art]}</svg>
      ${p.hi ? `<span class="site-hi">${esc(p.hi)}</span>` : ''}
      ${visited ? '<span class="site-done">✓ Explored</span>' : ''}
    </div>
    <div class="site-body">
      <b>${esc(p.name)}</b>
      <span class="site-ex">${esc(first)}</span>
      <span class="site-go">${I.play} Listen · ~${mins} min</span>
    </div>
  </a>`;
}

async function homeView(parts, q, token) {
  const sod = storyOfTheDay();
  const j = journey(); const visitedN = Object.keys(j.visited).length;
  app.innerHTML = `
  <section class="hero">
    <div class="hero-text">
      <p class="kicker">Himalayan AI Innovation Showcase · GDG Siliguri</p>
      <h1>Voices of the Himalayan Railway</h1>
      <p class="lede">Scan a QR code at any station or sight and hear its story in a natural voice, in English, हिन्दी, नेपाली or বাংলা. Ask questions, choose how the story is told, and add your own voice.</p>
      <div class="row"><a class="btn big" href="#/scan">${I.scan} Scan a QR code</a><a class="btn big ghost light" href="#/p/ghum">${I.play} Start at Ghum</a></div>
    </div>
    <div class="hero-fig scroll" aria-label="Route map: tap a station">${profileSVG()}</div>
  </section>

  <section class="band highlights">
    <a class="sod" href="#/p/${sod.id}">
      <small>Story of the day</small>
      <b>${esc(sod.name)}</b>
      <span>${esc(sod.story.split('. ').slice(0, 2).join('. '))}.</span>
      <em>${I.play} Listen</em>
    </a>
    <div class="near panel">
      <h3>${I.pin} You are here</h3>
      <p class="note" id="nearmsg">Find the heritage places closest to you.</p>
      <button id="nearbtn" class="btn small">Find places near me</button>
      <div id="nearlist" class="nearlist"></div>
    </div>
    <a class="jcard panel" href="#/journey">
      <h3>My journey</h3>
      <div class="meter big"><i style="width:${Math.round(visitedN / PLACES.length * 100)}%"></i></div>
      <p><b>${visitedN}</b> of ${PLACES.length} places explored · <b>${earned().filter((b) => b.got).length}</b> badges</p>
      ${j.recent.length ? `<p class="note">Recently: ${j.recent.slice(0, 3).map((id) => esc(byId(id)?.name)).join(', ')}</p>` : '<p class="note">Scan or tap a place to start collecting.</p>'}
    </a>
  </section>

  <section class="band">
    <h2>The heritage trail: every station on the line</h2>
    <p class="sub">Follow the toy train uphill. 87 km, 14 stops, from 146 m to 2,258 m. Ticks show where you've been.</p>
    <div class="grid signs">${STATIONS.map((p) => `<a class="tile ${j.visited[p.id] ? 'done' : ''}" href="#/p/${p.id}">${sign(p)}<span class="km">${p.km} km${j.visited[p.id] ? ' · explored ✓' : ''}</span></a>`).join('')}</div>
  </section>

  <section class="band tint">
    <h2>Darjeeling sights</h2>
    <p class="sub">Stories for the places travellers visit around town.</p>
    <div class="grid sites">${SITES.map((p) => siteCard(p, j.visited[p.id], p.story)).join('')}</div>
  </section>

  ${COMMUNITY_PLACES.length ? `<section class="band">
    <h2>Places added by the community</h2>
    <p class="sub">Spots locals and visitors care about, added with their stories and reviewed by our team. Each has its own QR code.</p>
    <div class="grid sites">${COMMUNITY_PLACES.map((p) => siteCard(p, j.visited[p.id], p.translations?.[listenLang] || p.story)).join('')}</div>
    <p class="row"><a class="btn ghost" href="#/add">${I.mic} Add a story about a new place</a></p>
  </section>` : ''}

  <section class="band">
    <h2>Railway timeline</h2>
    <ol class="timeline">${DHR_TIMELINE.map((t) => `<li><b>${esc(t.year)}</b><a href="#/p/${t.place}">${esc(t.text)}</a></li>`).join('')}</ol>
    <p class="note">Every date comes from a cited source: see "Sources &amp; verified facts" on each place.</p>
  </section>

  <section class="band tint">
    <h2>Recent voices from the community</h2>
    <div id="recent" class="stories"><p class="muted">Loading stories…</p></div>
    <p class="row"><a class="btn ghost" href="#/stories">All community stories</a> <a class="btn" href="#/add">${I.mic} Add your story</a></p>
  </section>

  <section class="band why">
    <h2>Why it matters</h2>
    <div class="grid four">
      <div><b>Preserve heritage</b><p>Stories, voices and memories kept for future generations.</p></div>
      <div><b>Better visitor experience</b><p>Interactive, meaningful tourism in the visitor's own language.</p></div>
      <div><b>Support local communities</b><p>Local people, railway workers and the tea ecosystem tell their own stories.</p></div>
      <div><b>Trustworthy AI</b><p>Stories grounded in verified facts, with sources, and traditions clearly labelled.</p></div>
    </div>
  </section>
  <footer class="foot">Built for the Himalayan AI Innovation Showcase · Google Developer Groups Siliguri. Heritage stories are original texts based on cited public sources.</footer>`;

  const fig = $('.hero-fig'); if (fig && fig.scrollWidth > fig.clientWidth) fig.scrollLeft = fig.scrollWidth;

  $('#nearbtn').onclick = () => {
    const msg = $('#nearmsg');
    if (!navigator.geolocation) { msg.textContent = 'This browser cannot find your location.'; return; }
    msg.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition((pos) => {
      const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const list = PLACES.map((p) => ({ p, d: distanceKm(me, p) })).sort((a, b) => a.d - b.d).slice(0, 3);
      if (list[0].d > 60) msg.textContent = `You're about ${Math.round(list[0].d)} km from the railway. Here's where the line is closest:`;
      else msg.textContent = `Closest to you: ${list[0].p.name}, ${list[0].d < 1 ? "less than 1 km" : "about " + list[0].d.toFixed(1) + " km"} away.`;
      $('#nearlist').innerHTML = list.map((o) => `<a href="#/p/${o.p.id}"><b>${esc(o.p.name)}</b><small>${o.d < 1 ? '<1' : o.d.toFixed(1)} km</small></a>`).join('');
    }, (err) => { msg.textContent = err.code === 1 ? 'Location permission was blocked. You can still scan a QR code or pick a place.' : 'Could not get your location right now.'; }, { enableHighAccuracy: true, timeout: 10000 });
  };

  const stories = (await safeStories()).slice(0, 3);
  if (token !== routeToken || !$('#recent')) return;
  renderStories($('#recent'), stories, listenLang, 'No approved stories yet. Be the first to add one!');
}

// ── STORIES (the "More" feed) ────────────────────────────────
async function storiesView(parts, q, token) {
  app.innerHTML = `
  <section class="band">
    <div class="split"><div><h2>Community stories</h2><p class="sub">Memories from locals, railway workers and visitors, reviewed by our team before they appear.</p></div><a class="btn" href="#/add">${I.mic} Add your story</a></div>
    <div class="filters">
      <label>Place <select id="fplace"><option value="">All places</option>${allPlaces().map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select></label>
      <label>Sort <select id="fsort"><option value="new">Newest</option><option value="likes">Most liked</option></select></label>
      <button id="playall" class="btn alt">${I.play} Play all in ${esc(langName(listenLang))}</button>
    </div>
    <div id="feed" class="stories"><p class="muted">Loading…</p></div>
  </section>`;
  const all = await safeStories();
  if (token !== routeToken) return;
  const current = () => {
    let list = all.filter((s) => !$('#fplace').value || s.placeId === $('#fplace').value);
    if ($('#fsort').value === 'likes') list = [...list].sort((a, b) => (b.likes || 0) - (a.likes || 0));
    return list;
  };
  const draw = () => renderStories($('#feed'), current(), listenLang, 'No stories here yet.');
  $('#fplace').onchange = draw; $('#fsort').onchange = draw;
  $('#playall').onclick = () => { const list = current(); if (!list.length) return toast('No stories to play.'); player.playQueue(list.map((s) => storyTrack(s, listenLang))); };
  draw();
}

// ── MY JOURNEY (no login: saved on this device) ──────────────
async function journeyView() {
  const j = journey(); const badges = earned();
  const visited = PLACES.filter((p) => j.visited[p.id]);
  app.innerHTML = `
  <section class="band">
    <h2>My journey</h2>
    <p class="sub">Your memory vault: places you've explored, stories you saved and badges you earned. Saved on this device, with no login needed.</p>
    <div class="meter big"><i style="width:${Math.round(visited.length / PLACES.length * 100)}%"></i></div>
    <p><b>${visited.length}</b> of ${PLACES.length} places explored</p>
    <h3>Badges</h3>
    <div class="grid badges">${badges.map((b) => `<div class="badge ${b.got ? 'got' : ''}"><b>${esc(b.name)}</b><small>${esc(b.desc)}</small><span>${b.got ? 'Earned' : 'Locked'}</span></div>`).join('')}</div>
    <h3>Saved</h3>
    <div id="saved" class="stories">${j.saved.length ? j.saved.map((s) => `
      <article class="story" data-sid="${esc(s.id)}"><header><div><b>${esc(s.title)}</b><small>${s.type === 'ai' ? `AI story · ${esc(langName(s.lang))}` : 'Place'}</small></div></header>
      ${s.text ? `<p class="excerpt">${esc(s.text)}</p>` : ''}
      <div class="row">${s.type === 'ai' ? `<button class="btn small" data-play data-key="${esc(s.id)}">${I.play} Play</button>` : `<a class="btn small" href="#/p/${esc(s.placeId)}">${I.play} Open</a>`}<button class="btn small ghost" data-rm>Remove</button></div></article>`).join('') : '<p class="muted">Nothing saved yet. Use "Save" on any place or AI story.</p>'}</div>
    <h3>Explored</h3>
    <p>${visited.length ? visited.map((p) => `<a class="chip-btn" href="#/p/${p.id}">${esc(p.name)}</a>`).join(' ') : '<span class="muted">No places yet: scan a QR code to begin.</span>'}</p>
  </section>`;
  $('#saved').onclick = (e) => {
    const card = e.target.closest('[data-sid]'); if (!card) return;
    const s = journey().saved.find((x) => x.id === card.dataset.sid); if (!s) return;
    if (e.target.closest('[data-play]')) player.play({ key: s.id, kind: 'speech', sentences: splitSentences(s.text), lang: s.lang, title: s.title, subtitle: 'Saved AI story · phone voice' });
    if (e.target.closest('[data-rm]')) { removeSaved(s.id); card.remove(); }
  };
}

// ── ADD STORY ────────────────────────────────────────────────
async function addView(parts, q) {
  const user = getUser();
  if (!user) {
    app.innerHTML = `<section class="band narrow"><h2>Add your story</h2><p>Sign in with Google to record or write a story. Listening never needs a login.</p><button class="btn big" data-signin>Sign in with Google</button></section>`;
    $('[data-signin]').onclick = () => signIn().catch((e) => toast(e.message));
    return;
  }
  const pre = q.get('place') || '';
  app.innerHTML = `
  <section class="band narrow">
    <h2>Add your story</h2>
    <p class="sub">Record your voice in any language, or type. We write out your recording and translate it into English, Hindi, Nepali and Bengali. Our team reviews every story before it goes public.</p>
    <form id="form" class="form">
      <label>Your name <input id="name" required maxlength="60" value="${esc(user.name || '')}"></label>
      <label>You are a <select id="role">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>Place <select id="place" required><option value="">Choose a station or site</option>
        <optgroup label="Stations and sights">${PLACES.map((p) => `<option value="${p.id}" ${p.id === pre ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>
        ${COMMUNITY_PLACES.length ? `<optgroup label="Places added by the community">${COMMUNITY_PLACES.map((p) => `<option value="${p.id}" ${p.id === pre ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</optgroup>` : ''}
        <option value="__new">➕ A new place that isn't listed</option></select></label>

      <fieldset class="rec" id="newplace" hidden>
        <legend>About the new place</legend>
        <p class="note">After our team approves your story, this place gets its own page and QR code, so other visitors can listen to its stories and add their own.</p>
        <label>Name of the place <input id="npname" maxlength="80" placeholder="e.g. Old Mirik bridge"></label>
        <label>Describe the place in a few sentences (what it is, where it is, why it matters) <textarea id="npdesc" rows="4" maxlength="1500"></textarea></label>
        <div class="row"><button type="button" id="npgps" class="btn ghost small">${I.pin} Use my current location</button><span id="npgpsnote" class="note">Optional: helps visitors find it nearby.</span></div>
      </fieldset>

      <fieldset class="rec">
        <legend>Record your voice (optional, up to ${MAX_RECORD_SECONDS / 60} min)</legend>
        ${canRecord() ? `<div class="rec-row"><button type="button" id="recbtn" class="btn rec-btn">${I.mic} Start recording</button><span id="rectime">0:00</span><span class="meter"><i id="lvl"></i></span></div>
        <audio id="preview" controls hidden></audio>
        <button type="button" id="tx" class="btn alt small" hidden>${I.spark} Write out my recording (AI)</button>
        <p id="recnote" class="note"></p>` : '<p class="note">This browser cannot record audio. You can still type your story.</p>'}
      </fieldset>

      <fieldset class="rec">
        <legend>Add a photo (optional)</legend>
        <div class="row"><label class="btn ghost small" for="photo">Choose or take a photo</label><input id="photo" type="file" accept="image/*" hidden><span id="photonote" class="note"></span></div>
        <img id="photoprev" class="sphoto" alt="Your photo" hidden>
        <p class="note">Only share photos you took yourself, or have permission to share.</p>
      </fieldset>

      <label>Language of your story <select id="slang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}">${v.label} · ${v.native}</option>`).join('')}</select></label>
      <label>Your story (check and correct the text) <textarea id="text" rows="8" required maxlength="5000" placeholder="Tell us a memory of the toy train or this place…"></textarea></label>
      <label class="check"><input type="checkbox" id="consent" required> I agree to share my story${canRecord() ? ', voice recording' : ''} and photo publicly on this site, and I have permission from anyone mentioned.</label>
      <button class="btn big" id="submit">Submit for review</button>
      <p id="status" class="note" aria-live="polite"></p>
    </form>
  </section>`;

  let audio = null, recorder = null, photo = null, voiceProfile = null; // how the storyteller sounds (for matched AI voices)
  // New place (optional): shown when "A new place" is chosen.
  let gps = null;
  const syncNew = () => { const on = $('#place').value === '__new'; $('#newplace').hidden = !on; $('#npname').required = on; $('#npdesc').required = on; };
  $('#place').onchange = syncNew; syncNew();
  $('#npgps').onclick = () => {
    const n = $('#npgpsnote');
    if (!navigator.geolocation) { n.textContent = 'This browser cannot find your location.'; return; }
    n.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(
      (p) => { gps = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }; n.textContent = `Location added (${gps.lat}, ${gps.lng}).`; },
      (err) => { n.textContent = err.code === 1 ? 'Location permission was blocked: that\'s fine, it\'s optional.' : 'Could not get your location.'; },
      { enableHighAccuracy: true, timeout: 10000 });
  };
  $('#photo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { photo = await resizePhoto(f); $('#photoprev').src = photo.url; $('#photoprev').hidden = false; $('#photonote').textContent = 'Photo added.'; }
    catch { $('#photonote').textContent = 'Could not read that photo.'; }
  };
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const recbtn = $('#recbtn');
  recbtn && (recbtn.onclick = async () => {
    if (recorder) { recorder.stop(); return; }
    try {
      audio = null; voiceProfile = null; $('#preview').hidden = true; $('#tx').hidden = true; $('#recnote').textContent = '';
      recorder = await startRecording({
        onTick: (s) => ($('#rectime').textContent = fmt(s) + ' / ' + fmt(MAX_RECORD_SECONDS)),
        onLevel: (l) => ($('#lvl').style.width = Math.min(100, l * 160) + '%'),
        onStop: (r) => {
          recorder = null; recbtn.innerHTML = `${I.mic} Record again`; recbtn.classList.remove('live'); $('#lvl').style.width = '0';
          if (r.error) { $('#recnote').textContent = r.error; return; }
          audio = r.audio; $('#preview').src = r.url; $('#preview').hidden = false; $('#tx').hidden = false;
          $('#recnote').textContent = `Recorded ${fmt(r.seconds)}. Now tap "Write out my recording", or type the story yourself.`;
        }
      });
      recbtn.innerHTML = `${I.stop} Stop recording`; recbtn.classList.add('live');
    } catch (e) { toast('Microphone not available: ' + (e.message || e)); }
  });
  $('#tx') && ($('#tx').onclick = async () => {
    if (!audio) return;
    const b = $('#tx'); b.disabled = true; b.textContent = 'Listening to your recording…';
    try {
      const r = await transcribe(audio);
      $('#text').value = r.text; $('#slang').value = r.lang; voiceProfile = r.voice;
      $('#recnote').textContent = `Detected ${langName(r.lang)}. Please check the text and fix any mistakes.`;
    } catch (e) {
      console.warn(e);
      $('#recnote').textContent = aiAvailable() ? 'AI could not write it out right now. Please type a short summary; your recording is still saved.' : 'Offline: please type a short summary. Your recording is saved and our team can write it out later.';
    }
    b.disabled = false; b.innerHTML = `${I.spark} Write out again`;
  });

  $('#form').onsubmit = async (e) => {
    e.preventDefault();
    const st = $('#status'); const btn = $('#submit');
    const story = { name: $('#name').value.trim(), role: $('#role').value, placeId: $('#place').value, lang: $('#slang').value, text: $('#text').value.trim() };
    if (!story.placeId || !story.text) return;
    if (story.placeId === '__new' && ($('#npname').value.trim().length < 2 || !$('#npdesc').value.trim())) { st.textContent = 'Please give the new place a name and a short description.'; return; }
    btn.disabled = true;
    st.textContent = 'Translating into the other languages…';
    try { story.translations = await translateAll(story.text, story.lang); }
    catch { story.translations = { [story.lang]: story.text }; st.textContent = 'Translation will be done by our team.'; }
    // How the storyteller sounds, so translations can be read in a similar natural voice.
    if (audio && !voiceProfile && aiAvailable()) {
      st.textContent = 'Listening to your voice…';
      try { voiceProfile = await detectVoice(audio); } catch (e) { console.warn(e); }
    }
    story.voice = voiceProfile || null;
    try {
      let placeName, isNew = story.placeId === '__new';
      if (isNew) {
        // The place description is translated now, once, so its page works in every language.
        const name = $('#npname').value.trim(), description = $('#npdesc').value.trim();
        st.textContent = 'Translating the place description…';
        let translations = { [story.lang]: description };
        try { translations = await translateAll(description, story.lang); } catch {}
        st.textContent = 'Saving the new place…';
        story.placeId = await addPlace({ name, description, lang: story.lang, translations, ...(gps || {}) });
        placeName = name;
      } else placeName = byId(story.placeId).name;
      st.textContent = 'Saving…';
      await addStory(story, audio, photo && { data: photo.data, mime: photo.mime });
      app.innerHTML = `<section class="band narrow done"><h2>Thank you, ${esc(story.name)}!</h2>
        <p>Your story about <b>${esc(placeName)}</b> was sent for review. It will appear on the site once our team approves it.</p>
        ${isNew ? '<p>Once approved, <b>' + esc(placeName) + '</b> gets its own page and QR code, so other visitors can listen to its stories and add theirs.</p>' : ''}
        <p>${isNew ? '' : `<a class="btn" href="#/p/${story.placeId}">Back to ${esc(placeName)}</a> `}<a class="btn ghost" href="#/add">Add another</a></p></section>`;
    } catch (err) { st.textContent = 'Could not save: ' + (err.message || err); btn.disabled = false; }
  };
}

// ── ADMIN ────────────────────────────────────────────────────
async function adminView(parts, q, token) {
  if (!isAdmin()) {
    app.innerHTML = `<section class="band narrow"><h2>Admin</h2><p>${getUser() ? 'This account is not an admin. Add your email to ADMIN_EMAILS in src/config.js and firestore.rules.' : 'Sign in with the admin Google account.'}</p>${getUser() ? '' : '<button class="btn" data-signin>Sign in</button>'}</section>`;
    $('[data-signin]') && ($('[data-signin]').onclick = () => signIn().catch((e) => toast(e.message)));
    return;
  }
  app.innerHTML = `
  <section class="band">
    <div class="split"><h2>Review stories</h2><div class="tabs"><button class="chip-btn on" data-tab="pending">Pending</button><button class="chip-btn" data-tab="approved">Approved</button><button class="chip-btn" data-tab="rejected">Rejected</button></div></div>
    <div id="queue" class="stories"><p class="muted">Loading…</p></div>
  </section>
  <section class="band">
    <h2>Voice &amp; AI check</h2>
    <p class="sub">Asks the text model and each natural-voice model for one tiny reply and shows exactly what happened. Uses one request per model.</p>
    <div class="row"><button id="vcheck" class="btn ghost">${I.speaker} Run the check</button></div>
    <div id="vres" class="vres" aria-live="polite"></div>
  </section>
  <section class="band tint">
    <h2>Heritage story translations</h2>
    <p class="sub">Prepare Hindi, Nepali and Bengali versions of all ${PLACES.length} heritage stories once. After that they play for every visitor, even offline. Takes a few minutes on the free AI tier.</p>
    <p id="hstat" class="note"></p>
    <div class="row"><button id="hgo" class="btn">${I.spark} Prepare missing translations</button><button id="hdl" class="btn ghost">Download JSON (for offline bundle)</button></div>
  </section>`;

  let tab = 'pending', places = {};
  // Natural voices for every language except the one the storyteller recorded in (their real voice is used there).
  // Detects the storyteller's voice first if needed (older recordings), so the AI voice sounds like them.
  const makeVoices = async (s, t, say) => {
    if (s.hasAudio && !s.voice) {
      say('Listening to the recording…');
      try { const a = await recordingData(s); if (a) { s.voice = await detectVoice(a); await updateStory(s.id, { voice: s.voice }); } } catch (e) { console.warn(e); }
    }
    return prepareStoryVoices({ ...s, text: t[s.lang] || s.text, translations: t }, (l) => say(`Making ${langName(l)} voice…`));
  };
  const newPlaceOf = (s) => { const np = places[s.placeId]; return np && np.status !== 'approved' ? np : null; };
  // A place proposed with this story: approved together with it.
  const newPlaceBlock = (np) => `
      <fieldset class="rec newplace-admin">
        <legend>New place proposed with this story · <span class="pill warn">${esc(np.status)}</span></legend>
        <label>Name <input data-np="name" maxlength="80" value="${esc(np.name)}"></label>
        <label>Description (${esc(langName(np.lang))}) <textarea data-np="desc" rows="3" maxlength="1500">${esc(np.description)}</textarea></label>
        <p class="note">${np.lat != null ? `Location: <a href="https://www.google.com/maps?q=${np.lat},${np.lng}" target="_blank" rel="noopener">${np.lat}, ${np.lng}</a>` : 'No location given.'} Approving the story also publishes this place with its own page and QR code.</p>
      </fieldset>`;
  // Shown after approving a story with a new place: its QR code, ready to print.
  const placeQr = async (id, name) => {
    const url = qrUrl(id);
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#111111', light: '#ffffff' } });
    return `<div class="approved-place"><h3>${esc(name)} is now public</h3>
      <div class="row"><div class="code mini-qr">${svg}</div>
      <div><p>Visitors who scan this QR code open the place's page and hear its stories.</p>
      <p class="row"><a class="btn small" href="#/qr?place=${esc(id)}">Print QR code</a><a class="btn small ghost" href="#/p/${esc(id)}">Open the place</a></p></div></div></div>`;
  };
  const load = async () => {
    const el = $('#queue'); el.innerHTML = '<p class="muted">Loading…</p>';
    let list = [];
    try { list = await listStories(tab); } catch (e) { el.innerHTML = `<p class="note">Could not load: ${esc(e.message)}. Check firestore.rules admin email.</p>`; return; }
    try { places = await listPlacesAdmin(); } catch (e) { console.warn(e); places = {}; }
    if (token !== routeToken) return;
    el.innerHTML = list.length ? list.map(adminCard).join('') : `<p class="muted">No ${tab} stories.</p>`;
    el.onclick = async (e) => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      const card = b.closest('.story'); const s = list.find((x) => x.id === card.dataset.id);
      const read = () => { const t = {}; $$('textarea[data-l]', card).forEach((ta) => { if (ta.value.trim()) t[ta.dataset.l] = ta.value.trim(); }); return t; };
      b.disabled = true;
      try {
        if (b.dataset.a === 'play') player.play({ key: 'adm:' + s.id, kind: 'audio', getSrc: () => recordingUrl(s), title: s.name, subtitle: 'Original recording' });
        if (b.dataset.a === 'say') { const l = b.dataset.l; player.play({ key: 'adm:' + s.id + l, kind: 'speech', sentences: splitSentences($(`textarea[data-l="${l}"]`, card).value), lang: l, title: s.name, subtitle: langName(l) }); }
        if (b.dataset.a === 'photo') { const ph = await getPhoto(s.id); const img = $(`img[data-ph="${CSS.escape(s.id)}"]`, card); if (ph && img) { img.src = base64ToUrl(ph.data, ph.mime); img.hidden = false; } else toast('No photo found.'); }
        if (b.dataset.a === 'tr') {
          const t = read(); const src = t[s.lang] || s.text;
          const all = await translateAll(src, s.lang);
          for (const [l, v] of Object.entries(all)) { const ta = $(`textarea[data-l="${l}"]`, card); if (ta) ta.value = v; }
          toast('Translated. Check, then Save or Approve.');
        }
        if (b.dataset.a === 'save' || b.dataset.a === 'approve') {
          const t = read();
          const np = newPlaceOf(s);
          if (np && b.dataset.a === 'approve') {
            // Publish the new place first, so the story never points at a hidden place.
            const name = $('[data-np="name"]', card).value.trim() || np.name;
            const description = $('[data-np="desc"]', card).value.trim() || np.description;
            let translations = np.translations || {};
            if (description !== np.description) {
              translations = { [np.lang]: description };
              if (aiAvailable()) { b.textContent = 'Translating the place…'; try { translations = await translateAll(description, np.lang); } catch {} }
            }
            await updatePlace(np.id, { status: 'approved', name, description, translations });
            places[np.id] = { ...np, status: 'approved', name, description, translations };
          }
          await updateStory(s.id, { text: t[s.lang] || s.text, translations: t, ...(b.dataset.a === 'approve' ? { status: 'approved' } : {}) });
          toast(b.dataset.a === 'approve' ? 'Approved: now public. Making its natural voices in every language…' : 'Saved.');
          if (b.dataset.a === 'approve') {
            // Every language gets its natural voice NOW, once, stored for everyone (the real voice stays as is).
            const story = { ...s, status: 'approved', text: t[s.lang] || s.text, translations: t };
            makeVoices(story, t, () => {}).then((n) => n && toast(`${s.name}'s story: ${n} natural voice${n > 1 ? 's' : ''} ready in other languages.`));
            if (np) card.innerHTML = await placeQr(np.id, places[np.id].name);
            else card.remove();
          }
        }
        if (b.dataset.a === 'voices') {
          const n = await makeVoices(s, read(), (msg) => (b.textContent = msg));
          const vp = $('.vprofile', card); if (vp) vp.textContent = voiceLabel(s.voice);
          toast(n ? `${n} voice${n > 1 ? 's' : ''} ready and stored: visitors hear them instantly.` : 'No voices made (natural voice unavailable, or no translations yet).');
          b.innerHTML = `${I.speaker} Prepare matched voices`;
        }
        if (b.dataset.a === 'reject') {
          await updateStory(s.id, { status: tab === 'approved' ? 'hidden' : 'rejected' });
          const np = newPlaceOf(s); if (np) await updatePlace(np.id, { status: 'rejected' });
          card.remove(); toast('Removed from public view.');
        }
        if (b.dataset.a === 'delete') { await deleteStory(s.id, s.audioPath); card.remove(); toast('Deleted.'); }
      } catch (err) { toast('Error: ' + (err.message || err)); }
      b.disabled = false;
    };
  };
  const adminCard = (s) => `
    <article class="story admin" data-id="${esc(s.id)}">
      <header><div><b>${esc(s.name)}</b><small>${esc(ROLES[s.role] || s.role)} · ${esc(byId(s.placeId)?.name || places[s.placeId]?.name || s.placeId)}${newPlaceOf(s) ? ' (new place)' : ''} · original: ${esc(langName(s.lang))} · ${ago(s.createdAt)}</small></div><div class="row">${s.hasPhoto ? `<button class="btn small ghost" data-a="photo">Show photo</button>` : ''}${s.hasAudio ? `<button class="btn small" data-a="play" data-key="adm:${esc(s.id)}">${I.play} Recording</button>` : '<span class="pill">No audio</span>'}</div></header>
      ${newPlaceOf(s) ? newPlaceBlock(newPlaceOf(s)) : ''}
      <img class="sphoto" data-ph="${esc(s.id)}" alt="Submitted photo" hidden>
      ${s.hasAudio ? `<p class="note vprofile">${esc(voiceLabel(s.voice))}</p>` : ''}
      <div class="langs">${Object.keys(LANGS).map((l) => `<label><span class="lh">${esc(langName(l))}${l === s.lang ? ' (original)' : ''} <button type="button" class="link" data-a="say" data-l="${l}" data-key="adm:${esc(s.id)}${l}">listen</button></span><textarea data-l="${l}" rows="4">${esc(l === s.lang ? s.text : s.translations?.[l] || '')}</textarea></label>`).join('')}</div>
      <div class="row">
        <button class="btn small alt" data-a="tr">${I.spark} AI translate from original</button>
        <button class="btn small ghost" data-a="save">Save edits</button>
        <button class="btn small ghost" data-a="voices" title="Make the translated audio now (voice matched to the storyteller) and cache it for everyone">${I.speaker} Prepare matched voices</button>
        ${tab !== 'approved' ? '<button class="btn small" data-a="approve">Approve & publish</button>' : ''}
        <button class="btn small ghost" data-a="reject">${tab === 'approved' ? 'Hide' : 'Reject'}</button>
        ${tab !== 'pending' ? '<button class="btn small ghost danger" data-a="delete">Delete</button>' : ''}
      </div>
    </article>`;
  $$('[data-tab]').forEach((b) => (b.onclick = () => { $$('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); tab = b.dataset.tab; load(); }));
  load();

  // Voice & AI check: what each model answers, in plain words + the raw error for troubleshooting.
  const FIX = {
    appcheck: 'Firebase → Security → App Check → Apps: register the web app with reCAPTCHA Enterprise and your site key. On localhost, add the debug token.',
    limit: 'Free limit used up. Wait (per-minute limits reset in a minute; daily limits reset at midnight Pacific time) or add billing (Blaze) for higher limits.',
    billing: 'This model needs billing on the project. The app skips it and uses the other voice model.',
    unavailable: 'This model name isn\'t available to your project. The app skips it. If both voice models show this, update TTS_MODELS in src/config.js.',
    network: 'Check the internet connection and try again.',
    other: 'See the message. Also check Firebase → AI Logic is set up with the Gemini Developer API.'
  };
  $('#vcheck').onclick = async () => {
    const b = $('#vcheck'); b.disabled = true; b.setAttribute('data-loading', '');
    $('#vres').innerHTML = '<p class="note">Checking…</p>';
    const res = await checkVoices();
    $('#vres').innerHTML = res.map((r) => `<div class="vrow ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? '✓' : '✗'} ${esc(r.model)}</b>
      <span>${r.ok ? 'Working' : esc(TTS_REASON[r.kind] || TTS_REASON.other)}</span>
      ${r.ok ? '' : `<small>${esc(FIX[r.kind] || FIX.other)}</small><code>${esc(r.detail)}</code>`}</div>`).join('');
    b.disabled = false; b.removeAttribute('data-loading');
  };

  // Heritage translations
  const status = async () => {
    const tr = await getHeritageTranslations();
    const need = PLACES.length * 3; let have = 0;
    PLACES.forEach((p) => ['hi', 'ne', 'bn'].forEach((l) => tr[p.id]?.[l] && have++));
    $('#hstat').textContent = `${have} of ${need} translations ready.`;
    return tr;
  };
  status();
  $('#hgo').onclick = async () => {
    if (!aiAvailable()) return toast('AI is not available (demo mode or offline).');
    const b = $('#hgo'); b.disabled = true;
    const tr = await getHeritageTranslations();
    for (const p of PLACES) {
      if (['hi', 'ne', 'bn'].every((l) => tr[p.id]?.[l])) continue;
      $('#hstat').textContent = `Translating ${p.name}…`;
      try {
        const out = await translateAll(p.story, 'en');
        for (const l of ['hi', 'ne', 'bn']) if (out[l]) await saveHeritageTranslation(p.id, l, out[l]);
      } catch (e) { toast(`${p.name}: ${e.message || e}. Waiting, then continuing…`); }
      await new Promise((r) => setTimeout(r, 7000)); // stay under free-tier rate limits
    }
    await status(); b.disabled = false; toast('Heritage translations done.');
  };
  $('#hdl').onclick = async () => {
    const tr = await getHeritageTranslations();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(tr, null, 1)], { type: 'application/json' }));
    a.download = 'heritage-translations.json'; a.click();
    toast('Put this file in public/data/ and deploy again for full offline support.');
  };
}

// ── SCAN (in-app QR scanner) ─────────────────────────────────
async function scanView(parts, q, token) {
  app.innerHTML = `
  <section class="band narrow scanpage">
    <h2>${I.scan} Scan a QR code</h2>
    <p class="sub">Point your camera at the QR code at any station or sight. The story starts playing automatically.</p>
    <div class="cam" id="cam">
      <video id="video" playsinline muted></video>
      <div class="frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <button id="camstart" class="btn big">${I.scan} Start camera</button>
    </div>
    <p id="scanmsg" class="note" aria-live="polite"></p>
    <div class="row">
      <label class="btn ghost" for="photo">Use a photo instead</label>
      <input id="photo" type="file" accept="image/*" capture="environment" hidden>
      <a class="btn ghost" href="#/">See all places</a>
    </div>
  </section>`;
  const msg = $('#scanmsg');
  const found = (text) => {
    const bad = foreignHost(text);
    if (bad) {
      msg.innerHTML = `<b class="warn-text">⚠ Careful: this QR code is not from Voices of the Himalayan Railway.</b> It points to <b>${esc(bad)}</b>, so we did not open it. It may be a fake sticker: please tell the station staff or our team.`;
      return false;
    }
    const id = placeFromText(text);
    if (!id) { msg.textContent = 'That QR code is not one of ours. Look for the yellow station sign QR codes.'; return false; }
    if (scanner) { scanner.stop(); scanner = null; }
    if (navigator.vibrate) navigator.vibrate(80);
    msg.textContent = `Found ${byId(id).name}!`;
    location.hash = `#/p/${id}?qr&auto`;
    return true;
  };
  const start = async () => {
    if (!canScan()) { msg.textContent = 'This browser cannot use the camera. Use "Use a photo instead", or scan with your phone camera app.'; return; }
    $('#camstart').hidden = true; msg.textContent = 'Starting camera…';
    try {
      scanner = await startScanner($('#video'), (text) => found(text));
      if (token !== routeToken) { scanner.stop(); scanner = null; return; }
      $('#cam').classList.add('live'); msg.textContent = 'Looking for a QR code…';
    } catch (e) {
      $('#camstart').hidden = false;
      msg.textContent = /denied|NotAllowed/i.test(String(e?.name || e?.message)) ? 'Camera permission was blocked. Allow camera access for this site in your browser settings, or use a photo instead.'
        : location.protocol !== 'https:' && location.hostname !== 'localhost' ? 'The camera only works on a secure (https) link. Open the live web.app link.'
        : 'Could not open the camera: ' + (e.message || e);
    }
  };
  $('#camstart').onclick = start;
  $('#photo').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    msg.textContent = 'Reading the photo…';
    try { const text = await scanImageFile(f); if (!text) msg.textContent = 'No QR code found in that photo. Try again closer and in good light.'; else found(text); }
    catch { msg.textContent = 'Could not read that photo.'; }
  };
  // Start right away when the person arrived by tapping "Scan" (the browser may still ask for camera permission).
  start();
}

// ── QR CODES ─────────────────────────────────────────────────
// Only the admin prints QR codes, and they always point to SITE_URL (config.js): nobody can make
// official-looking codes for another website from inside the app.
const qrUrl = (id) => `${SITE_URL.replace(/\/+$/, '')}/#/p/${encodeURIComponent(id)}?qr`;

async function qrView(parts, q) {
  if (!isAdmin()) {
    app.innerHTML = `<section class="band narrow"><h2>QR codes</h2><p>Only our team prints QR codes. To hear a place's story, <a href="#/scan">scan its QR code</a> or pick it from <a href="#/">the route</a>.</p>${getUser() ? '' : '<button class="btn" data-signin>Admin sign in</button>'}</section>`;
    $('[data-signin]') && ($('[data-signin]').onclick = () => signIn().catch((e) => toast(e.message)));
    return;
  }
  const only = q?.get('place') && byId(q.get('place'));
  app.innerHTML = `
  <section class="band no-print">
    <h2>${only ? `QR code for ${esc(only.name)}` : 'QR codes for every place'}</h2>
    <p class="sub">Print these and place them at stations and sites. Scanning opens that place's story directly.</p>
    <p class="note">Every code points to <b>${esc(SITE_URL)}</b>. This address is fixed in <code>src/config.js</code> and can't be changed here.</p>
    <div class="filters"><button id="print" class="btn">Print</button>${only ? '<a class="btn ghost" href="#/qr">All places</a>' : ''}</div>
    ${!only && COMMUNITY_PLACES.length ? `<p class="note">Includes ${COMMUNITY_PLACES.length} place${COMMUNITY_PLACES.length > 1 ? 's' : ''} added by the community.</p>` : ''}
  </section>
  <section class="band qrs" id="qrs"></section>`;
  const draw = async () => {
    const cards = await Promise.all((only ? [only] : allPlaces()).map(async (p) => {
      const url = qrUrl(p.id);
      const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#111111', light: '#ffffff' } });
      return `<div class="qr" data-qr="${esc(p.id)}">${sign(p)}<div class="code">${svg}</div><p>${p.community ? 'Scan to hear local stories' : 'Scan to hear the story'}<br><small>English · हिन्दी · नेपाली · বাংলা</small></p>
        <div class="row qr-actions no-print"><button class="btn small" data-print aria-label="Print the QR code for ${esc(p.name)}">Print</button><button class="btn small ghost" data-png aria-label="Download the QR code for ${esc(p.name)} as an image">Download</button></div></div>`;
    }));
    $('#qrs').innerHTML = cards.join('');
  };
  $('#print').onclick = () => window.print();
  // One card: print only it (big, centred), or download it as a PNG image for a print shop.
  $('#qrs').onclick = async (e) => {
    const card = e.target.closest('.qr'); if (!card) return;
    const p = byId(card.dataset.qr); if (!p) return;
    if (e.target.closest('[data-print]')) {
      document.body.classList.add('print-one'); card.classList.add('printing');
      const done = () => { document.body.classList.remove('print-one'); card.classList.remove('printing'); removeEventListener('afterprint', done); };
      addEventListener('afterprint', done);
      window.print();
    }
    if (e.target.closest('[data-png]')) {
      const a = document.createElement('a');
      a.href = await QRCode.toDataURL(qrUrl(p.id), { width: 1200, margin: 2, errorCorrectionLevel: 'M' });
      a.download = `qr-${p.id}.png`; a.click();
      toast(`Downloaded the QR code for ${p.name}.`);
    }
  };
  draw();
}

// ── start ────────────────────────────────────────────────────
shell();
loadCommunityPlaces(); // device copy first (instant), then online once Firebase is ready
route();
initFirebase().then(() => loadCommunityPlaces()).then(() => route({ keepScroll: true })).catch((e) => { console.error(e); toast('Could not connect to Firebase: ' + e.message, 6000); });

if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
