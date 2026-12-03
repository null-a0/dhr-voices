"use client";
import { useEffect, useState } from "react";
import { qrCodeUrl } from "@/services/qr/links";

// The QR code maker is only used by admins: it loads on first use instead of with the app.
const loadQrLibrary = () => import("qrcode").then((module) => module.default);

const QR_OPTIONS = { margin: 1, errorCorrectionLevel: "M" as const, color: { dark: "#111111", light: "#ffffff" } };
const PNG_WIDTH = 1200;

export async function qrPngDataUrl(placeId: string) {
  const qr = await loadQrLibrary();
  return qr.toDataURL(qrCodeUrl(placeId), { width: PNG_WIDTH, margin: 2, errorCorrectionLevel: "M" });
}

/** The QR code for a place, as crisp SVG (prints sharp at any size). */
export function QrCode({ placeId, className }: { placeId: string; className?: string }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let cancelled = false;
    loadQrLibrary()
      .then((qr) => qr.toString(qrCodeUrl(placeId), { ...QR_OPTIONS, type: "svg" }))
      .then((markup) => !cancelled && setSvg(markup));
    return () => {
      cancelled = true;
    };
  }, [placeId]);
  return <div className={`qr-code ${className ?? ""}`} dangerouslySetInnerHTML={{ __html: svg }} />;
}
