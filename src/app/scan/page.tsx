import type { Metadata } from "next";
import { ScanView } from "@/components/pages/scan-view";

export const metadata: Metadata = { title: "Scan a QR code" };

export default function ScanPage() {
  return <ScanView />;
}
