// The in-app QR scanner: the phone camera → our QR code → a place id.
// Uses the browser's BarcodeDetector when there is one (fast, Chrome on Android), otherwise jsQR,
// which is only downloaded on phones that need it.

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorClass {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}

const SCAN_INTERVAL_MS = 120; // about 8 checks a second
const JSQR_MAX_SIDE = 640;

export const canScan = () =>
  typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

let detector: BarcodeDetectorLike | null | undefined;
async function nativeDetector(): Promise<BarcodeDetectorLike | null> {
  if (detector !== undefined) return detector;
  detector = null;
  const Detector = (
    window as unknown as { BarcodeDetector?: BarcodeDetectorClass }
  ).BarcodeDetector;
  try {
    if (
      Detector &&
      (await Detector.getSupportedFormats()).includes("qr_code")
    ) {
      detector = new Detector({ formats: ["qr_code"] });
    }
  } catch {
    detector = null;
  }
  return detector;
}

let canvas: HTMLCanvasElement | null = null;
const loadJsQr = () => import("jsqr").then((module) => module.default);

async function decode(
  source: CanvasImageSource,
  width: number,
  height: number
): Promise<string | null> {
  const native = await nativeDetector();
  if (native) {
    try {
      const codes = await native.detect(source);
      if (codes.length) return codes[0].rawValue;
    } catch {
      // fall through to jsQR
    }
  }

  canvas ??= document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const scale = Math.min(1, JSQR_MAX_SIDE / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const jsQR = await loadJsQr();
  return (
    jsQR(image.data, image.width, image.height, {
      inversionAttempts: "dontInvert",
    })?.data ?? null
  );
}

/** Starts the back camera in `video` and calls `onCode` for every QR code seen. */
export async function startScanner(
  video: HTMLVideoElement,
  onCode: (text: string) => void
): Promise<{ stop: () => void }> {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  try {
    await video.play();
  } catch (error) {
    // e.g. the visitor left the page while it started: release the camera, don't leave it on.
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
    throw error;
  }

  let stopped = false;
  let busy = false;
  let lastCheck = 0;
  const tick = async (now: number) => {
    if (stopped) return;
    if (!busy && now - lastCheck > SCAN_INTERVAL_MS && video.readyState >= 2) {
      busy = true;
      lastCheck = now;
      try {
        const code = await decode(video, video.videoWidth, video.videoHeight);
        if (code && !stopped) onCode(code);
      } catch {
        // keep scanning
      }
      busy = false;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return {
    stop() {
      stopped = true;
      stream.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    },
  };
}

/** Reads a QR code from a photo (when the camera is blocked, or on a computer). */
export async function scanImageFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    return await decode(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}
