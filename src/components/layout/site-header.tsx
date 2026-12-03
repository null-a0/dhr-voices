"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ScanLine } from "lucide-react";
import { LANGS, LANG_CODES, isLang } from "@/config/app";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth, useOnline, usePreferences } from "@/hooks/use-stores";
import { errorMessage } from "@/lib/async";
import { cn } from "@/lib/utils";
import { signIn, signOut } from "@/services/firebase/auth";
import { cycleTextSize, setListenLang } from "@/services/preferences";
import { toast } from "@/services/toast";
import { BrandMark } from "./brand-mark";

const navLink =
  "flex-none rounded-sm px-3 py-2.5 text-sm font-semibold whitespace-nowrap text-white no-underline transition-colors hover:bg-white/16";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/p/") || pathname === "/place";
  return pathname === href;
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, isAdmin } = useAuth();
  const { listenLang } = usePreferences();
  const online = useOnline();

  const toggleAuth = async () => {
    try {
      if (user) await signOut();
      else await signIn();
    } catch (error) {
      toast(`Sign-in failed: ${errorMessage(error)}`);
    }
  };

  return (
    <header className="on-blue no-print sticky top-0 z-20 flex flex-wrap items-center gap-3.5 border-b border-[#123a6b] bg-primary px-[max(3vw,12px)] py-2 text-white">
      <Link href="/" aria-label="Home" className="flex items-center gap-2.5 text-[13px] leading-tight text-white no-underline">
        <BrandMark className="size-[38px] text-sign" />
        <span>
          Voices of the
          <br />
          <b className="font-heading text-sm sm:text-lg">Himalayan Railway</b>
        </span>
      </Link>

      <nav aria-label="Main" className="flex flex-1 gap-1 overflow-x-auto max-[860px]:order-3 max-[860px]:basis-full">
        <Link
          href="/scan"
          aria-current={pathname === "/scan" ? "page" : undefined}
          className={cn(navLink, "inline-flex items-center gap-1.5 bg-sign text-[#111] hover:bg-sign-hover")}
        >
          <ScanLine className="size-[18px]" aria-hidden /> Scan QR
        </Link>
        {siteConfig.mainNav
          .filter((item) => !item.admin || isAdmin)
          .map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn(navLink, active && "bg-white/16")}>
                {item.title}
              </Link>
            );
          })}
      </nav>

      <div className="flex flex-wrap items-center gap-2 max-[860px]:ml-auto">
        <label className="flex items-center gap-1.5 text-[13px]">
          <span className="max-sm:hidden">Listen in</span>
          <select
            value={listenLang}
            onChange={(event) => isLang(event.target.value) && setListenLang(event.target.value)}
            className="min-h-[38px] cursor-pointer rounded-sm border-0 bg-sign px-2.5 font-bold text-[#111]"
            aria-label="Language to listen in"
          >
            {LANG_CODES.map((code) => (
              <option key={code} value={code}>
                {LANGS[code].native}
              </option>
            ))}
          </select>
        </label>
        <Button
          variant="light"
          size="sm"
          aria-label="Change text size"
          title="Text size"
          onClick={() => toast(`Text size ${cycleTextSize()}%`)}
        >
          A<small className="text-[.75em]">A</small>
        </Button>
        {!online && <Badge variant="sign">Offline: saved copies on</Badge>}
        <Button
          variant="light"
          size="sm"
          onClick={toggleAuth}
          title={user ? `Signed in as ${user.email ?? user.name}` : "Sign in with Google (only needed to add or like stories)"}
        >
          {user ? "Sign out" : "Sign in"}
        </Button>
      </div>
    </header>
  );
}
