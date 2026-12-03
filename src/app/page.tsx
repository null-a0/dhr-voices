import { DHR_TIMELINE } from "@/data/places-extra";
import { HomeHero } from "@/components/home/home-hero";
import { Highlights } from "@/components/home/highlights";
import { CommunityPlaces, SightGrid, StationGrid } from "@/components/home/place-grids";
import { RecentStories } from "@/components/home/recent-stories";
import { TimelineScale } from "@/components/railway/timeline-scale";
import { SiteFooter } from "@/components/layout/site-footer";
import { Section, SectionHeading } from "@/components/shared/section";

export default function HomePage() {
  return (
    <>
      <HomeHero />
      <Highlights />

      <Section tint>
        <SectionHeading
          title="The heritage trail: every station on the line"
          sub="Follow the toy train uphill. 87 km, 14 stops, from 146 m to 2,258 m. Ticks show where you've been."
        />
        <StationGrid />
      </Section>

      <Section>
        <SectionHeading title="Darjeeling sights" sub="Stories for the places travellers visit around town." />
        <SightGrid />
        <CommunityPlaces />
      </Section>

      <Section tint>
        <h2>Railway timeline</h2>
        <TimelineScale events={DHR_TIMELINE} toYear={new Date().getFullYear()} />
        <p className="text-sm text-muted-foreground">
          Every date comes from a cited source: see &quot;Sources &amp; verified facts&quot; on each place.
        </p>
      </Section>

      <Section>
        <h2 className="mb-4">Recent voices from the community</h2>
        <RecentStories />
      </Section>

      <SiteFooter />
    </>
  );
}
