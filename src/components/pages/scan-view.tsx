"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ScanLine } from "lucide-react";
import { Section } from "@/components/shared/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { errorMessage } from "@/lib/async";
import { placeHref, withQuery } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { findPlace } from "@/services/places/community-places";
import { foreignHost, placeIdFromQr } from "@/services/qr/links";
import { canScan, scanImageFile, startScanner } from "@/services/qr/scanner";

const FOUND_VIBRATION_MS = 80;

type ScanMessage =
  { kind: "note"; text: string } | { kind: "foreign"; host: string } | null;

const noSubscribe = () => () => {};
const NO_CAMERA =
  'This browser cannot use the camera. Use "Use a photo instead", or scan with your phone camera app.';

function cameraError(error: unknown) {
  const text = `${(error as { name?: string })?.name ?? ""} ${errorMessage(error)}`;
  if (/denied|NotAllowed/i.test(text)) {
    return "Camera permission was blocked. Allow camera access for this site in your browser settings, or use a photo instead.";
  }
  if (location.protocol !== "https:" && location.hostname !== "localhost") {
    return "The camera only works on a secure (https) link. Open the live web.app link.";
  }
  return `Could not open the camera: ${errorMessage(error)}`;
}

/** The in-app QR scanner: point the camera at a station's code and its story starts playing. */
export function ScanView() {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const scanner = useRef<{ stop: () => void } | null>(null);
  const onPage = useRef(false);
  /** Counts camera starts, so a slow, older start can't replace (and leak past) a newer one. */
  const attempts = useRef(0);
  const [live, setLive] = useState(false);
  const [message, setMessage] = useState<ScanMessage>({
    kind: "note",
    text: "Starting camera…",
  });
  const cameraAvailable = useSyncExternalStore(
    noSubscribe,
    canScan,
    () => true
  );

  const stop = useCallback(() => {
    scanner.current?.stop();
    scanner.current = null;
    setLive(false);
  }, []);

  /** Returns true when the code opened a place. */
  const found = useCallback(
    (text: string) => {
      const host = foreignHost(text);
      if (host) {
        setMessage({ kind: "foreign", host });
        return false;
      }
      const id = placeIdFromQr(text);
      if (!id) {
        setMessage({
          kind: "note",
          text: "That QR code is not one of ours. Look for the yellow station sign QR codes.",
        });
        return false;
      }
      stop();
      navigator.vibrate?.(FOUND_VIBRATION_MS);
      setMessage({ kind: "note", text: `Found ${findPlace(id)?.name ?? id}!` });
      router.push(withQuery(placeHref(id), "qr&auto"));
      return true;
    },
    [router, stop]
  );

  /** Opens the camera; the "Starting camera…" message is shown by the caller. */
  const start = useCallback(() => {
    if (!video.current || !canScan()) return;
    const attempt = ++attempts.current;
    startScanner(video.current, found)
      .then((started) => {
        // Keep only the newest camera, and only while the visitor is still here: any other is
        // switched off at once, or it would keep running (camera light on) after leaving.
        if (!onPage.current || attempt !== attempts.current)
          return started.stop();
        scanner.current?.stop();
        scanner.current = started;
        setLive(true);
        setMessage({ kind: "note", text: "Looking for a QR code…" });
      })
      .catch((error) => setMessage({ kind: "note", text: cameraError(error) }));
  }, [found]);

  // Start right away (the browser may still ask for permission); stop the camera when leaving.
  useEffect(() => {
    onPage.current = true;
    start();
    return () => {
      onPage.current = false;
      scanner.current?.stop();
      scanner.current = null;
    };
  }, [start]);

  const readPhoto = async (file: File | undefined) => {
    if (!file) return;
    setMessage({ kind: "note", text: "Reading the photo…" });
    try {
      const text = await scanImageFile(file);
      if (text) found(text);
      else
        setMessage({
          kind: "note",
          text: "No QR code found in that photo. Try again closer and in good light.",
        });
    } catch {
      setMessage({ kind: "note", text: "Could not read that photo." });
    }
  };

  return (
    <Section narrow>
      <h2 className="mb-1.5 flex items-center gap-2">
        <ScanLine className="text-sign size-[22px]" aria-hidden /> Scan a QR
        code
      </h2>
      <p className="text-muted-foreground mb-[18px]">
        Point your camera at the QR code at any station or sight. The story
        starts playing automatically.
      </p>

      <div className="relative grid aspect-3/4 max-h-[70vh] w-full place-items-center overflow-hidden rounded-lg bg-[#0d2a4d]">
        <video
          ref={video}
          playsInline
          muted
          className={cn(
            "absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-300",
            live && "opacity-100"
          )}
        />
        <div
          className={cn(
            "frame pointer-events-none absolute z-1 aspect-square w-[62%]",
            live && "live"
          )}
          aria-hidden
        >
          <i />
          <i />
          <i />
          <i />
        </div>
        {!live && (
          <Button
            size="lg"
            variant="sign"
            className="relative z-2"
            disabled={!cameraAvailable}
            onClick={() => {
              setMessage({ kind: "note", text: "Starting camera…" });
              start();
            }}
          >
            <ScanLine /> Start camera
          </Button>
        )}
      </div>

      <p className="text-muted-foreground my-2 text-sm" aria-live="polite">
        {!cameraAvailable && message?.kind !== "foreign" ? (
          NO_CAMERA
        ) : message?.kind === "foreign" ? (
          <>
            <b className="text-destructive mb-1 block">
              ⚠ Careful: this QR code is not from Voices of the Himalayan
              Railway.
            </b>
            It points to <b>{message.host}</b>, so we did not open it. It may be
            a fake sticker: please tell the station staff or our team.
          </>
        ) : (
          message?.text
        )}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2.5">
        <label
          className={cn(
            buttonVariants({ variant: "outline" }),
            "cursor-pointer"
          )}
        >
          Use a photo instead
          <input
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(event) => void readPhoto(event.target.files?.[0])}
          />
        </label>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          See all places
        </Link>
      </div>
    </Section>
  );
}
