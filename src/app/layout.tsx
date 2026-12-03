import type { Metadata, Viewport } from "next";
import { Archivo, Noto_Sans, Noto_Sans_Bengali, Noto_Sans_Devanagari } from "next/font/google";
import { siteConfig } from "@/config/site";
import { DEMO_MODE } from "@/config/app";
import { LEGACY_REDIRECT_SCRIPT } from "@/lib/legacy-redirect";
import { SiteHeader } from "@/components/layout/site-header";
import { DemoBanner } from "@/components/layout/demo-banner";
import { PlayerBar } from "@/components/layout/player-bar";
import { Toaster } from "@/components/layout/toaster";
import { Providers } from "@/providers";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], weight: ["600", "800"] });
const noto = Noto_Sans({ variable: "--font-noto", subsets: ["latin"], weight: ["400", "600", "700"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], weight: ["400", "700"] });
const bengali = Noto_Sans_Bengali({ variable: "--font-bengali", subsets: ["bengali"], weight: ["400", "700"] });

export const metadata: Metadata = {
  title: { default: siteConfig.name, template: `%s · ${siteConfig.name}` },
  description: siteConfig.description,
  metadataBase: new URL(siteConfig.url),
  manifest: "/manifest.webmanifest",
  icons: { icon: { url: "/icons/icon.svg", type: "image/svg+xml" }, apple: "/icons/icon-192.png" },
  openGraph: { title: siteConfig.name, description: siteConfig.description, siteName: siteConfig.name, type: "website" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: siteConfig.themeColor,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${archivo.variable} ${noto.variable} ${devanagari.variable} ${bengali.variable} antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LEGACY_REDIRECT_SCRIPT }} />
      </head>
      <body>
        <Providers>
          <a href="#main" className="on-sign absolute top-0 -left-[999px] z-50 bg-sign p-2.5 text-[#111] focus:left-2">
            Skip to content
          </a>
          <SiteHeader />
          {DEMO_MODE && <DemoBanner />}
          <main id="main">{children}</main>
          <PlayerBar />
          <Toaster />
        </Providers>
      </body>
    </html>
  );
}
