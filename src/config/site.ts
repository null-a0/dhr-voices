import { SITE_URL } from "@/config/app";

export interface NavItem {
  title: string;
  href: string;
  /** Shown only to admins. */
  admin?: boolean;
}

export const siteConfig = {
  name: "Voices of the Himalayan Railway",
  shortName: "DHR Voices",
  description: "AI-powered audio stories from the people, places and history of the Darjeeling Himalayan Railway.",
  url: SITE_URL,
  themeColor: "#1d4f8f",
  mainNav: [
    { title: "Route", href: "/" },
    { title: "Stories", href: "/stories" },
    { title: "My journey", href: "/journey" },
    { title: "Add story", href: "/add" },
    { title: "QR codes", href: "/qr", admin: true },
    { title: "Admin", href: "/admin", admin: true },
  ] as NavItem[],
  footerNav: [
    { title: "Scan a QR code", href: "/scan" },
    { title: "Community stories", href: "/stories" },
    { title: "Add your story", href: "/add" },
    { title: "My journey", href: "/journey" },
  ] as NavItem[],
};
