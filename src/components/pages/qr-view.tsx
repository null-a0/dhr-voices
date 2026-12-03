"use client";
// Only our team prints QR codes, and they always point to SITE_URL: nobody can make official-looking
// codes for another website from inside the app.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SITE_URL } from "@/config/app";
import { QrCode, qrPngDataUrl } from "@/components/admin/qr-code";
import { StationSign } from "@/components/railway/station-sign";
import { Section } from "@/components/shared/section";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAllPlaces, useAuth, useCommunityPlaces } from "@/hooks/use-stores";
import { toast } from "@/services/toast";
import type { Place } from "@/types";
import { AuthLoading, SignInPrompt } from "./sign-in-prompt";

/** Prints only this card, big and centred. */
function printOne(card: HTMLElement) {
  document.body.classList.add("print-one");
  card.classList.add("printing");
  const done = () => {
    document.body.classList.remove("print-one");
    card.classList.remove("printing");
    removeEventListener("afterprint", done);
  };
  addEventListener("afterprint", done);
  window.print();
}

function QrCard({ place }: { place: Place }) {
  const download = async () => {
    const link = document.createElement("a");
    link.href = await qrPngDataUrl(place.id);
    link.download = `qr-${place.id}.png`;
    link.click();
    toast(`Downloaded the QR code for ${place.name}.`);
  };
  return (
    <div className="qr-card grid break-inside-avoid gap-2.5 rounded-sm border-2 border-[#111] bg-white p-3.5 text-center text-[#111]">
      <StationSign place={place} />
      <QrCode placeId={place.id} />
      <p className="font-bold">
        {place.community ? "Scan to hear local stories" : "Scan to hear the story"}
        <br />
        <small className="font-normal">English · हिन्दी · नेपाली · বাংলা</small>
      </p>
      <div className="no-print flex flex-wrap justify-center gap-2.5">
        <Button
          size="sm"
          aria-label={`Print the QR code for ${place.name}`}
          onClick={(event) => printOne(event.currentTarget.closest(".qr-card") as HTMLElement)}
        >
          Print
        </Button>
        <Button size="sm" variant="outline" aria-label={`Download the QR code for ${place.name} as an image`} onClick={download}>
          Download
        </Button>
      </div>
    </div>
  );
}

function QrSheet() {
  const only = useSearchParams().get("place");
  const places = useAllPlaces();
  const community = useCommunityPlaces();
  const single = only ? places.find((place) => place.id === only) : undefined;
  const shown = single ? [single] : places;

  return (
    <>
      <Section className="no-print">
        <h2 className="mb-1.5">{single ? `QR code for ${single.name}` : "QR codes for every place"}</h2>
        <p className="mb-2 text-muted-foreground">Print these and place them at stations and sites. Scanning opens that place&apos;s story directly.</p>
        <p className="my-2 text-sm text-muted-foreground">
          Every code points to <b>{SITE_URL}</b>. This address is fixed in <code>src/config/app.ts</code> and can&apos;t be changed here.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => window.print()}>Print</Button>
          {single && (
            <Link href="/qr" className={buttonVariants({ variant: "outline" })}>
              All places
            </Link>
          )}
        </div>
        {!single && community.length > 0 && (
          <p className="my-2 text-sm text-muted-foreground">
            Includes {community.length} place{community.length > 1 ? "s" : ""} added by the community.
          </p>
        )}
      </Section>
      <section className="band qr-grid grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-4">
        {shown.map((place) => (
          <QrCard key={place.id} place={place} />
        ))}
      </section>
    </>
  );
}

export function QrView() {
  const { user, ready, isAdmin } = useAuth();
  if (!ready) return <AuthLoading />;
  if (!isAdmin) {
    const explanation = (
      <p>
        Only our team prints QR codes. To hear a place&apos;s story, <Link href="/scan">scan its QR code</Link> or pick it
        from <Link href="/">the route</Link>.
      </p>
    );
    if (user) {
      return (
        <Section narrow>
          <h2 className="mb-2">QR codes</h2>
          {explanation}
        </Section>
      );
    }
    return (
      <SignInPrompt title="QR codes" label="Admin sign in">
        {explanation}
      </SignInPrompt>
    );
  }
  return <QrSheet />;
}
