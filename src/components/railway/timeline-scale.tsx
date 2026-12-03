// The railway's history at true time scale: the three building years are a yellow notch, its working
// life a long blue band. Events close in time share one marker.
import Link from "next/link";
import { placeHref } from "@/lib/routes";
import type { WholeLineEvent } from "@/types";

const FROM_YEAR = 1870;
const GROUP_WITHIN_YEARS = 5;
const NAMES: [number, string][] = [
  [1878, "Built in three years"],
  [1953, "Everest, and a school for climbers"],
  [1999, "World Heritage"],
  [2010, "The landslide"],
];

interface EventGroup {
  first: number;
  last: number;
  items: WholeLineEvent[];
}

function groupEvents(events: WholeLineEvent[]): EventGroup[] {
  const groups: EventGroup[] = [];
  for (const event of events) {
    const year = Number(event.year);
    const last = groups.at(-1);
    if (last && year - last.last <= GROUP_WITHIN_YEARS) {
      last.items.push(event);
      last.last = year;
    } else {
      groups.push({ first: year, last: year, items: [event] });
    }
  }
  return groups;
}

const nameOf = (group: EventGroup) => NAMES.find(([year]) => year >= group.first && year <= group.last)?.[1] ?? "";
const spanOf = (group: EventGroup) =>
  group.first === group.last ? String(group.first) : `${group.first}–${String(group.last).slice(2)}`;

export function TimelineScale({ events, toYear }: { events: WholeLineEvent[]; toYear: number }) {
  const to = toYear + 2;
  const pct = (year: number) => ((year - FROM_YEAR) / (to - FROM_YEAR)) * 100;
  const groups = groupEvents(events);
  const ticks: number[] = [];
  for (let year = 1880; year <= to; year += 20) ticks.push(year);
  const summary = groups.map((group) => `${spanOf(group)} ${nameOf(group)}`).join("; ");

  return (
    <>
      <div className="tscale" role="img" aria-label={`Timeline from ${FROM_YEAR} to today: ${summary}`}>
        <div className="tband">
          <i className="built" style={{ left: `${pct(1878)}%`, width: `${pct(1881) - pct(1878)}%` }} />
          <i className="service" style={{ left: `${pct(1881)}%`, right: `${100 - pct(to)}%` }} />
          {groups.map((group, index) => {
            const at = pct(group.first);
            const edge = at < 20 ? "start" : at > 80 ? "end" : "";
            return (
              <span key={group.first} className={`tm ${index % 2 ? "hi" : ""} ${edge}`} style={{ left: `${pct((group.first + group.last) / 2)}%` }}>
                <b>{spanOf(group)}</b>
                <span className="nm"> {nameOf(group)}</span>
              </span>
            );
          })}
        </div>
        <div className="taxis" aria-hidden>
          {ticks.map((year) => (
            <span key={year} style={{ left: `${pct(year)}%` }}>
              {year}
            </span>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-x-7 gap-y-5">
        {groups.map((group) => (
          <div key={group.first}>
            <h3 className="mb-1.5 text-xl font-bold text-blue-ink">{spanOf(group)}</h3>
            <ul className="grid gap-1.5">
              {group.items.map((event) => (
                <li key={event.text}>
                  <Link href={placeHref(event.place)} className="text-foreground no-underline hover:underline">
                    {event.text}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
