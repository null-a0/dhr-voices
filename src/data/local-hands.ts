// LOCAL HANDS: tea gardens, crafts, food and markets where a visitor's money goes to local people.
// Only long-established, publicly known places, with short descriptions and no prices or opening hours.
// lat/lng are APPROXIMATE (good enough to pick the nearest ones); the map link searches by name.
// ⚠ Before the event, check each entry with a local guide and add the small businesses you know.

export type LocalKind = "tea" | "craft" | "food" | "market";

export interface LocalSpot {
  id: string;
  name: string;
  kind: LocalKind;
  blurb: string;
  /** What a map search should look for. */
  mapQuery: string;
  lat: number;
  lng: number;
}

export const LOCAL_KIND_LABEL: Record<LocalKind, string> = {
  tea: "Tea garden",
  craft: "Local crafts",
  food: "Food & café",
  market: "Market",
};

export const LOCAL_SPOTS: LocalSpot[] = [
  {
    id: "happy-valley-tea",
    name: "Happy Valley Tea Estate",
    kind: "tea",
    blurb:
      "A tea garden just below Darjeeling town, growing tea since 1854. Walk the slopes and meet the people who pluck the leaves.",
    mapQuery: "Happy Valley Tea Estate, Darjeeling",
    lat: 27.06,
    lng: 88.263,
  },
  {
    id: "makaibari-tea",
    name: "Makaibari Tea Estate",
    kind: "tea",
    blurb:
      "One of the oldest tea estates of the Darjeeling hills, on the slopes just below Kurseong.",
    mapQuery: "Makaibari Tea Estate, Kurseong",
    lat: 26.866,
    lng: 88.278,
  },
  {
    id: "tibetan-self-help",
    name: "Tibetan Refugee Self Help Centre",
    kind: "craft",
    blurb:
      "Set up in 1959 at Lebong for Tibetan refugees. Families weave carpets and make handicrafts here, and you can buy directly from the makers.",
    mapQuery: "Tibetan Refugee Self Help Centre, Darjeeling",
    lat: 27.058,
    lng: 88.268,
  },
  {
    id: "glenarys",
    name: "Glenary's",
    kind: "food",
    blurb:
      "A heritage bakery and café from the British era on Nehru Road, near the Mall.",
    mapQuery: "Glenary's, Nehru Road, Darjeeling",
    lat: 27.042,
    lng: 88.264,
  },
  {
    id: "chowk-bazaar",
    name: "Chowk Bazaar, Darjeeling",
    kind: "market",
    blurb:
      "The town's busy lower market: vegetables, fruit, tea, warm clothes and handicrafts. Most shops close on Thursdays.",
    mapQuery: "Chowk Bazaar, Darjeeling",
    lat: 27.04,
    lng: 88.262,
  },
  {
    id: "kurseong-bazaar",
    name: "Kurseong bazaar",
    kind: "market",
    blurb:
      "The toy train runs right past the shop fronts here, so close you could almost reach the stalls from the window.",
    mapQuery: "Kurseong Bazaar, Kurseong",
    lat: 26.881,
    lng: 88.277,
  },
];

export const mapLink = (spot: LocalSpot) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot.mapQuery)}`;
