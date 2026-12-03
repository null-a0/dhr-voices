import type { Metadata } from "next";
import { Suspense } from "react";
import { QrView } from "@/components/pages/qr-view";

export const metadata: Metadata = { title: "QR codes", robots: { index: false } };

export default function QrPage() {
  return (
    <Suspense>
      <QrView />
    </Suspense>
  );
}
