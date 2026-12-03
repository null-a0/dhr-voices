// Small shared UI helpers used by every screen.
import { LANGS } from './config.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const toast = (msg, ms = 3400) => { const t = $('#toast'); if (!t) return; t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => (t.hidden = true), ms); };
export const mins = (text) => { const s = Math.round((text || '').split(/\s+/).length / 2.4); return s < 60 ? `${s} sec` : `${Math.round(s / 60)} min`; };
export const ago = (ms) => { if (!ms) return 'just now'; const d = (Date.now() - ms) / 864e5; return d < 1 ? 'today' : d < 2 ? 'yesterday' : `${Math.floor(d)} days ago`; };
export const langName = (l) => LANGS[l]?.label || l;
export const ROLES = { local: 'Local resident', worker: 'Railway worker', tea: 'Tea garden worker', guide: 'Guide / driver', visitor: 'Visitor', student: 'Student' };

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const I = {
  play: svg('M8 5v14l11-7z'),
  pause: svg('M7 5h4v14H7zM13 5h4v14h-4z'),
  stop: svg('M6 6h12v12H6z'),
  next: svg('M6 5l9 7-9 7zM16 5h3v14h-3z'),
  replay: svg('M12 5V2L7 6l5 4V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z'),
  heart: svg('M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z'),
  mic: svg('M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V22h2v-3.1A7 7 0 0 0 19 12z'),
  spark: svg('M12 2l2.2 6.3L20.5 10l-6.3 2.2L12 18.5l-2.2-6.3L3.5 10l6.3-1.7z'),
  scan: svg('M3 3h6v2H5v4H3zm12 0h6v6h-2V5h-4zM3 15h2v4h4v2H3zm16 0h2v6h-6v-2h4zM7 7h4v4H7zm6 0h4v4h-4zM7 13h4v4H7zm8 0h2v2h-2zm-2 2h2v2h-2zm2 2h2v-2'),
  share: svg('M18 16a3 3 0 0 0-2.4 1.2l-6.7-3.4a3 3 0 0 0 0-1.6l6.7-3.4A3 3 0 1 0 15 7l-6.7 3.4a3 3 0 1 0 0 3.2L15 17a3 3 0 1 0 3-1z'),
  save: svg('M6 3h12v18l-6-4-6 4z'),
  pin: svg('M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z'),
  download: svg('M12 16l-5-5h3V4h4v7h3zM5 18h14v2H5z'),
  speaker: svg('M4 9v6h4l5 4V5L8 9zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z'),
  continue: svg('M4 12h12l-4-4 1.4-1.4L20 13l-6.6 6.4L12 18l4-4H4z'),
  check: svg('M9.5 16.6 4.9 12l-1.4 1.4 6 6L21 7.9l-1.4-1.4z'),
  cross: svg('M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z')
};
// initials for a storyteller's avatar, e.g. "Pem Lama" → "PL"
export const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => [...w][0] || '').join('').toUpperCase() || '?';

export const sign = (p, big = false) => `
  <div class="sign ${big ? 'big' : ''}">
    <b>${esc(p.name)}</b>${p.hi ? `<span lang="hi">${esc(p.hi)}</span>` : ''}
    ${p.alt ? `<small>ALTITUDE ${p.alt.toLocaleString('en-IN')} M</small>` : p.type === 'site' ? '<small>DARJEELING</small>' : p.community ? '<small>COMMUNITY PLACE</small>' : '<small>DHR LOOP</small>'}
  </div>`;

// Share a link: native share sheet on phones, otherwise copy to clipboard.
export async function shareLink(title, url) {
  try {
    if (navigator.share) { await navigator.share({ title, text: `${title} · Voices of the Himalayan Railway`, url }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link copied. Paste it anywhere to share.'); }
  catch { toast(url, 8000); }
}

// Resize a picked photo to max 1024 px JPEG (fits in one Firestore document).
export async function resizePhoto(file, max = 1024) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
  let q = 0.8, url = c.toDataURL('image/jpeg', q);
  while (url.length > 900_000 && q > 0.4) { q -= 0.1; url = c.toDataURL('image/jpeg', q); }
  return { data: url.split(',')[1], mime: 'image/jpeg', url };
}
