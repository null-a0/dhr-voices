import Link from "next/link";
import { siteConfig } from "@/config/site";

/** Name and credit on the left, links on the right; stacks on a phone. */
export function SiteFooter() {
  return (
    <footer className="no-print flex flex-wrap items-start justify-between gap-x-10 gap-y-4 border-t border-line px-[max(5vw,16px)] py-8 text-sm text-muted-foreground">
      <div className="grid max-w-[60ch] gap-1">
        <b className="font-heading text-base text-foreground">{siteConfig.name}</b>
        <p>
          Heritage stories are original texts based on cited public sources, and local traditions are labelled as such.
          Community stories are read by our team before they appear.
        </p>
        <p>Built for the Himalayan AI Innovation Showcase, Google Developer Groups Siliguri.</p>
      </div>
      <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
        {siteConfig.footerNav.map((item) => (
          <Link key={item.href} href={item.href} className="py-1 font-semibold text-blue-ink no-underline hover:underline">
            {item.title}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
