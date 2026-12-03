import Link from "next/link";
import { Play, ScanLine } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { RouteHero } from "@/components/railway/route-profile";
import { placeHref } from "@/lib/routes";

export function HomeHero() {
  return (
    <section className="band on-blue grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-[clamp(20px,3vw,40px)] bg-primary text-white max-[860px]:grid-cols-1">
      <div>
        <h1 className="my-[.2em] mb-[.35em]">Voices of the Himalayan Railway</h1>
        <p className="max-w-[46ch] text-base opacity-95 sm:text-lg">
          Scan a QR code at any station or sight and hear its story in a natural voice, in English, हिन्दी, नेपाली or
          বাংলা. Ask questions, choose how the story is told, and add your own voice.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <Link href="/scan" className={buttonVariants({ variant: "sign", size: "lg" })}>
            <ScanLine /> Scan a QR code
          </Link>
          <Link href={placeHref("ghum")} className={buttonVariants({ variant: "light", size: "lg" })}>
            <Play fill="currentColor" /> Start at Ghum
          </Link>
        </div>
      </div>
      <div className="overflow-hidden rounded-lg border border-white/14 bg-[#0d2a4d]">
        <RouteHero />
      </div>
    </section>
  );
}
