// Drawings of the line, shared by every page so the whole app shows one picture of the railway:
//  • routeSVG: the altitude profile of the 14 stops, in four forms (wide hero, phone hero, place strip, journey)
//  • sightBanner: the same landscape for a Darjeeling sight, with a line drawing of the place
//  • timelineScale: the railway's history as a band at true time scale
import { STATIONS } from './places.js';
import { esc } from './ui.js';
import { hash } from './voice.js';

const KM = 87.5, TOP = 2300;
const alt = (s, i) => s.alt ?? (STATIONS[i - 1].alt + STATIONS[i + 1].alt) / 2; // Batasia has no published altitude
const fmt = (n) => Math.round(n).toLocaleString('en-IN');

// Hills, sky and snow peaks, drawn for a 1000 × 330 box and stretched to the requested height.
const scenery = (W, H) => `
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  <g transform="scale(${W / 1000} ${H / 330})">
    <path d="M560 170 L700 40 L742 78 L790 22 L860 96 L930 60 L1000 120 L1000 330 L560 330Z" fill="var(--far)"/>
    <path d="M700 40 L742 78 L722 74 L708 58 Z M790 22 L828 62 L806 56 L792 40Z" fill="var(--snow)"/>
    <path d="M0 300 L120 290 L260 240 L420 170 L560 120 L700 92 L820 70 L1000 90 L1000 330 L0 330Z" fill="var(--mid)"/>
    <path d="M0 318 L200 305 L380 260 L560 210 L760 180 L1000 200 L1000 330 L0 330Z" fill="var(--near)"/>
  </g>`;

const train = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(-12 16 12)" aria-hidden="true"><g class="train">
  <rect x="0" y="6" width="30" height="13" rx="3" fill="var(--loco)"/><rect x="4" y="0" width="11" height="9" rx="2" fill="var(--loco)"/><rect x="22" y="1" width="4" height="7" fill="var(--loco)"/>
  <circle cx="7" cy="21" r="3" fill="var(--track)"/><circle cx="22" cy="21" r="3" fill="var(--track)"/></g></g>`;

/* mode:
     'wide'    hero on laptops: every station named
     'compact' hero on phones: taller box, five stations named, big tap targets
     'strip'   top of a place page: short and wide, this station marked, the track up to it in yellow
   journey: true (with 'wide' or 'compact') colours the stations you have explored green, for My journey */
export function routeSVG({ mode = 'wide', here = null, visited = {}, journey = false, narrow = false } = {}) {
  const compact = mode === 'compact', strip = mode === 'strip', journeyMode = journey;
  // a strip has a phone version (narrow) so its label stays readable when the drawing shrinks
  const W = strip && narrow ? 640 : 1000, H = compact ? 700 : strip ? (narrow ? 230 : 170) : 330;
  const pad = compact ? { l: 60, r: 60, t: 230, b: 70 } : strip ? { l: 30, r: 30, t: narrow ? 76 : 48, b: 30 } : { l: 40, r: 110, t: 80, b: 40 };
  const x = (km) => pad.l + (km / KM) * (W - pad.l - pad.r);
  const y = (a) => H - pad.b - (a / TOP) * (H - pad.t - pad.b);
  const pts = STATIONS.map((s, i) => ({ ...s, X: x(s.km), Y: y(alt(s, i)), A: alt(s, i) }));
  const line = pts.map((p) => `${p.X.toFixed(1)},${p.Y.toFixed(1)}`).join(' ');
  const hi = here ? pts.findIndex((p) => p.id === here) : -1;
  const done = hi >= 0 ? pts.slice(0, hi + 1).map((p) => `${p.X.toFixed(1)},${p.Y.toFixed(1)}`).join(' ') : '';
  const fs = compact ? 34 : strip ? (narrow ? 28 : 17) : 15; // label size in drawing units (about 12–13 px on screen)

  // which stations get a name, and where it sits
  const KEY = { njp: ['start', 0, -1], tindharia: ['end', -1, -1], kurseong: ['end', -1, -1], ghum: ['end', -1, -1], darjeeling: ['end', 0, 1] };
  const label = (p, i) => {
    if (mode === 'wide') {
      return `<text class="lbl" x="${p.X + 4}" y="${p.Y - 14}" transform="rotate(-38 ${p.X + 4} ${p.Y - 14})" style="font-size:${fs}px">${esc(p.name)}</text>`;
    }
    if (strip) {
      if (i !== hi) return '';
      const anchor = p.X > W * .7 ? 'end' : p.X < W * .3 ? 'start' : 'middle';
      return `<text class="lbl here" x="${p.X}" y="${p.Y - (narrow ? 30 : 20)}" text-anchor="${anchor}" style="font-size:${fs}px">${esc(p.name)}, ${fmt(p.A)} m</text>`;
    }
    const k = KEY[p.id]; if (!k) return '';
    // name and height on two lines; above the dot for most, below it for Darjeeling (it sits under Ghum)
    const [anchor, dx, dy] = k;
    const tx = p.X + dx * 16, ty = dy < 0 ? p.Y - 40 - fs * 1.1 : p.Y + 70;
    return `<text class="lbl" x="${tx}" y="${ty}" text-anchor="${anchor}" style="font-size:${fs}px">${esc(p.name)}<tspan class="alt" x="${tx}" dy="${fs * 1.1}" style="font-size:${fs * .82}px">${fmt(p.A)} m</tspan></text>`;
  };
  const stop = (p, i) => {
    const isHere = i === hi, seen = journeyMode && visited[p.id];
    const r = compact ? 13 : strip ? (isHere ? (narrow ? 13 : 10) : narrow ? 7 : 5) : p.id === 'ghum' ? 9 : 6.5;
    const fill = journeyMode ? (seen ? 'var(--tea)' : 'var(--snow)') : strip && hi >= 0 && i > hi ? 'var(--snow)' : 'var(--sign)';
    return `<a href="#/p/${p.id}" class="stop${isHere ? ' here' : ''}${seen ? ' seen' : ''}" aria-label="${esc(p.name)}${p.alt ? `, ${fmt(p.alt)} metres` : ''}${seen ? ', explored' : ''}">
      <title>${esc(p.name)}${p.alt ? `, ${fmt(p.alt)} m` : ''}</title>
      <circle class="hit" cx="${p.X}" cy="${p.Y}" r="${compact ? 30 : strip ? 22 : 14}" fill="transparent"/>
      ${isHere ? `<circle cx="${p.X}" cy="${p.Y}" r="${r + 8}" fill="var(--sign)" opacity=".35"/>` : ''}
      <circle class="dot" cx="${p.X}" cy="${p.Y}" r="${r}" fill="${fill}" stroke="var(--track)" stroke-width="${compact ? 5 : 3}"/>
      ${label(p, i)}</a>`;
  };
  const tw = compact ? 9 : strip ? 6 : 5;
  // the train: just below Ghum on the wide map; lower down (Kurseong–Tung) on the phone map, clear of Ghum's label
  const [ta, tb] = compact ? [8, 9] : [10, 11];
  const trainAt = strip ? null : [(pts[ta].X + pts[tb].X) / 2, (pts[ta].Y + pts[tb].Y) / 2];
  const seenN = STATIONS.filter((s) => visited[s.id]).length;
  const titles = journeyMode ? {
    wide: `<text x="30" y="40" class="ann big">${seenN} of ${STATIONS.length} stations explored</text><text x="30" y="62" class="ann">Green stops are the ones you've visited. Tap any stop to go there.</text>`,
    compact: `<text x="${pad.l}" y="86" class="ann big" style="font-size:52px">${seenN} of ${STATIONS.length} stations</text><text x="${pad.l}" y="134" class="ann" style="font-size:32px">explored. Green stops are the ones</text><text x="${pad.l}" y="174" class="ann" style="font-size:32px">you've visited. Tap any stop.</text>`,
    strip: ''
  } : {
    wide: `<text x="30" y="40" class="ann big">Climbing 2,100 m in 87 km</text><text x="30" y="62" class="ann">Ghum, 2,258 m: India's highest railway station. Tap any station.</text>`,
    compact: `<text x="${pad.l}" y="86" class="ann big" style="font-size:52px">Climbing 2,100 m</text><text x="${pad.l}" y="134" class="ann" style="font-size:32px">in 87 km, to India's highest station.</text><text x="${pad.l}" y="174" class="ann" style="font-size:32px">Tap any station.</text>`,
    strip: ''
  };
  const aria = strip ? `Where ${esc(pts[hi]?.name || 'this place')} sits on the climb from New Jalpaiguri, 146 m, to Ghum, 2,258 m`
    : 'Altitude profile of the toy train route from New Jalpaiguri at 146 metres to Ghum at 2,258 metres';
  return `<svg class="profile ${mode}${narrow ? ' narrow' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${aria}">
    ${scenery(W, H)}
    <polyline points="${line}" fill="none" stroke="var(--track)" stroke-width="${tw}" stroke-linejoin="round" stroke-linecap="round"/>
    ${done ? `<polyline points="${done}" fill="none" stroke="var(--sign)" stroke-width="${tw - 2}" stroke-linejoin="round" stroke-linecap="round"/>`
      : `<polyline points="${line}" fill="none" stroke="var(--sign)" stroke-width="${compact ? 2.5 : 1.5}" stroke-dasharray="${compact ? '4 12' : '2 6'}"/>`}
    ${pts.map(stop).join('')}
    ${trainAt ? train(trainAt[0] - 16 * (compact ? 1.8 : 1), trainAt[1] - 26 * (compact ? 1.8 : 1), compact ? 1.8 : 1) : ''}
    ${titles[mode]}
    ${mode === 'wide' ? `<text x="54" y="318" class="ann">New Jalpaiguri, 146 m</text>` : ''}
    ${strip ? `<text x="${pts[0].X}" y="${H - 8}" class="ann end" style="font-size:${fs * .8}px">New Jalpaiguri, 146 m</text>${hi < 9 ? `<text x="${W - 12}" y="${pts[11].Y - (narrow ? 30 : 20)}" text-anchor="end" class="ann end" style="font-size:${fs * .8}px">Ghum, 2,258 m</text>` : ''}` : ''}
  </svg>`;
}

// ── Darjeeling sights: one landscape for all, the ridgelines shifted per place ──
export const ART = {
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
const SIGHT_ART = {
  'tiger-hill': 'mountain', 'ghum-monastery': 'temple', 'peace-pagoda': 'stupa', hmi: 'climb', zoo: 'paw',
  'happy-valley': 'tea', chowrasta: 'lamp', 'observatory-hill': 'temple', ropeway: 'ropeway', 'botanical-garden': 'flower', 'rock-garden': 'falls'
};
function hills(seed) {
  let s = parseInt(hash(seed), 36) % 2147483646 + 1;
  const r = (a, b) => { s = (s * 16807) % 2147483647; return a + (s % 1000) / 1000 * (b - a); };
  const ridge = (base, amp) => {
    let d = `M0 ${base.toFixed(1)}`;
    for (let x = 0; x < 200; x += 50) d += ` Q${x + 25} ${(base - r(0, amp)).toFixed(1)} ${x + 50} ${(base - r(-amp / 3, amp / 2)).toFixed(1)}`;
    return `<path d="${d} V80 H0Z"/>`;
  };
  return `<svg class="hills" viewBox="0 0 200 80" preserveAspectRatio="none" aria-hidden="true">${ridge(34, 26)}${ridge(52, 18)}${ridge(66, 10)}</svg>`;
}
// The banner on a sight card, and (big) at the top of a sight's own page.
export const sightBanner = (p, big = false) => `
  <div class="site-art${big ? ' big' : ''}" aria-hidden="true">
    ${hills(p.id)}
    <span class="icon"><svg viewBox="0 0 24 24">${ART[SIGHT_ART[p.id] || 'pin']}</svg></span>
    ${p.hi && !big ? `<span class="site-hi">${esc(p.hi)}</span>` : ''}
  </div>`;

// ── History at true time scale: events close in time share one marker ──
export function timelineScale(events) {
  const from = 1870, to = new Date().getFullYear() + 2, pct = (y) => ((y - from) / (to - from)) * 100;
  const groups = [];
  for (const e of events) {
    const y = Number(e.year), g = groups.at(-1);
    if (g && y - g.last <= 5) { g.items.push(e); g.last = y; } else groups.push({ first: y, last: y, items: [e] });
  }
  const NAMES = [[1878, 'Built in three years'], [1953, 'Everest, and a school for climbers'], [1999, 'World Heritage'], [2010, 'The landslide']];
  const name = (g) => NAMES.find(([y]) => y >= g.first && y <= g.last)?.[1] || '';
  const span = (g) => (g.first === g.last ? String(g.first) : `${g.first}–${String(g.last).slice(2)}`);
  const ticks = []; for (let y = 1880; y <= to; y += 20) ticks.push(y);
  return `
  <div class="tscale" role="img" aria-label="Timeline from ${from} to today: ${groups.map((g) => `${span(g)} ${name(g)}`).join('; ')}">
    <div class="tband">
      <i class="built" style="left:${pct(1878)}%;width:${pct(1881) - pct(1878)}%"></i>
      <i class="service" style="left:${pct(1881)}%;right:${100 - pct(to)}%"></i>
      ${groups.map((g, i) => `<span class="tm ${i % 2 ? 'hi' : ''} ${pct(g.first) < 20 ? 'start' : pct(g.first) > 80 ? 'end' : ''}" style="left:${pct((g.first + g.last) / 2)}%"><b>${span(g)}</b><span class="nm"> ${esc(name(g))}</span></span>`).join('')}
    </div>
    <div class="taxis" aria-hidden="true">${ticks.map((y) => `<span style="left:${pct(y)}%">${y}</span>`).join('')}</div>
  </div>
  <div class="tgroups">${groups.map((g) => `
    <div><h3>${span(g)}</h3><ul>${g.items.map((e) => `<li><a href="#/p/${esc(e.place)}">${esc(e.text)}</a></li>`).join('')}</ul></div>`).join('')}
  </div>`;
}
