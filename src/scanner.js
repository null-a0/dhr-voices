// In-app QR scanner: phone camera → finds our QR code → returns the place id.
// Uses the browser's built-in BarcodeDetector when available (fast, Chrome Android),
// otherwise the jsQR library (works in Safari/iPhone, Firefox, desktop).
// jsQR is loaded only when a phone has no built-in QR detector, so it never slows the first page.
let jsQRmod = null;
const loadJsQR = () => (jsQRmod ||= import('jsqr').then((m) => m.default));
import { byId, PLACES } from './places.js';
import { SITE_HOSTS } from './config.js';

export const canScan = () => !!navigator.mediaDevices?.getUserMedia;

// A QR code that is a web address on ANOTHER site (a fake or tampered sticker): returns that site's name.
export function foreignHost(text) {
  try {
    const u = new URL(String(text).trim());
    if (!/^https?:$/.test(u.protocol)) return u.protocol.replace(':', '');
    return SITE_HOSTS.includes(u.hostname) ? null : u.hostname;
  } catch { return null; } // not a URL (e.g. just a place id)
}

// Turn whatever text the QR holds into one of our place ids (or null). Codes from other sites are never accepted.
export function placeFromText(text) {
  if (!text || foreignHost(text)) return null;
  const m = String(text).match(/#\/p\/([a-z0-9-]+)/i) || String(text).match(/\/p\/([a-z0-9-]+)/i);
  if (m && byId(m[1].toLowerCase())) return m[1].toLowerCase();
  const t = String(text).trim().toLowerCase();
  if (byId(t)) return t;
  const byName = PLACES.find((p) => p.name.toLowerCase() === t);
  return byName ? byName.id : null;
}

let detector = null;
async function getDetector() {
  if (detector !== null) return detector;
  try {
    if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] });
    else detector = false;
  } catch { detector = false; }
  return detector;
}

const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

async function decodeFrame(source, w, h) {
  const det = await getDetector();
  if (det) {
    try { const codes = await det.detect(source); if (codes.length) return codes[0].rawValue; } catch {}
  }
  // jsQR fallback: scale down for speed.
  const scale = Math.min(1, 640 / Math.max(w, h));
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const jsQR = await loadJsQR();
  return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data || null;
}

// Start the live camera inside `video`. Calls onCode(text) for every QR seen.
export async function startScanner(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  video.srcObject = stream;
  video.setAttribute('playsinline', ''); video.muted = true;
  await video.play();
  let stopped = false, last = 0, busy = false;
  const tick = async (t) => {
    if (stopped) return;
    if (!busy && t - last > 120 && video.readyState >= 2) { // ~8 checks per second
      busy = true; last = t;
      try { const code = await decodeFrame(video, video.videoWidth, video.videoHeight); if (code && !stopped) onCode(code); } catch {}
      busy = false;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return { stop() { stopped = true; stream.getTracks().forEach((tr) => tr.stop()); video.srcObject = null; } };
}

// Read a QR code from a photo (for when the camera is blocked or on desktop).
export async function scanImageFile(file) {
  const bmp = await createImageBitmap(file);
  try { return await decodeFrame(bmp, bmp.width, bmp.height); } finally { bmp.close?.(); }
}
