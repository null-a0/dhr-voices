import type { Place, Source, WholeLineEvent } from "@/types";

// Extra knowledge for each place: map position, timeline, local traditions and sources.
// lat/lng are APPROXIMATE (good enough to find "nearest place"), not survey-accurate.
// `folklore` = local traditions / popular beliefs: shown separately from verified facts.

const wiki = (q: string): Source => ({ label: `Wikipedia: ${q}`, url: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(q)}` });

export const GENERAL_SOURCES: Source[] = [
  { label: 'UNESCO World Heritage: Mountain Railways of India', url: 'https://whc.unesco.org/en/list/944' },
  { label: 'IRCTC Tourism: New Jalpaiguri–Darjeeling route & station altitudes', url: 'https://www.irctctourism.com/gallery/Darjeeling.html' },
  { label: 'Wikipedia: Darjeeling Himalayan Railway', url: 'https://en.wikipedia.org/wiki/Darjeeling_Himalayan_Railway' }
];

// Whole-line timeline (only dates we can source).
export const DHR_TIMELINE: WholeLineEvent[] = [
  { year: '1878', text: 'Broad-gauge railway connects Calcutta to Siliguri.', place: 'siliguri-jn' },
  { year: '1879', text: 'Franklin Prestage begins building the 2 ft gauge line into the hills.', place: 'siliguri-jn' },
  { year: '1880', text: 'Line reaches Tindharia (March); Sukna and Kurseong stations open (August).', place: 'tindharia' },
  { year: '1881', text: 'The railway reaches Darjeeling.', place: 'darjeeling' },
  { year: '1953', text: 'Tenzing Norgay of Darjeeling and Edmund Hillary climb Everest.', place: 'hmi' },
  { year: '1954', text: 'Himalayan Mountaineering Institute founded in Darjeeling.', place: 'hmi' },
  { year: '1999', text: 'DHR inscribed as a UNESCO World Heritage Site.', place: 'darjeeling' },
  { year: '2010', text: 'Landslide at Tindharia cuts the Siliguri–Kurseong line for years.', place: 'tindharia' }
];

export const EXTRA: Record<string, Partial<Pick<Place, "lat" | "lng" | "folklore" | "timeline" | "sources">>> = {
  'njp': { lat: 26.683, lng: 88.442, sources: [wiki('New Jalpaiguri Junction railway station')] },
  'siliguri-town': { lat: 26.703, lng: 88.428, sources: [wiki('Siliguri Town railway station')] },
  'siliguri-jn': { lat: 26.711, lng: 88.428, timeline: [{ year: '1878', text: 'Broad gauge reaches Siliguri from Calcutta.' }, { year: '1879', text: 'Construction of the hill railway begins.' }], sources: [wiki('Siliguri Junction railway station')] },
  'sukna': { lat: 26.7917, lng: 88.3624, timeline: [{ year: '1880', text: 'Station opens in August.' }], sources: [wiki('Sukna railway station')] },
  'rongtong': { lat: 26.832, lng: 88.334, sources: [wiki('Rongtong railway station')] },
  'tindharia': { lat: 26.856, lng: 88.318, timeline: [{ year: '1880', text: 'The line reaches Tindharia in March.' }, { year: '2010', text: 'A landslide cuts the line to Kurseong for years.' }], sources: [wiki('Tindharia')] },
  'gayabari': { lat: 26.865, lng: 88.300, sources: [wiki('Gayabari railway station')] },
  'mahanadi': { lat: 26.872, lng: 88.290, sources: [wiki('Mahanadi railway station Darjeeling')] },
  'kurseong': { lat: 26.880, lng: 88.278, folklore: ['The name Kurseong is popularly said to mean "land of the white orchid".'], timeline: [{ year: '1880', text: 'Station opens in August.' }], sources: [wiki('Kurseong railway station')] },
  'tung': { lat: 26.910, lng: 88.272, sources: [wiki('Tung railway station')] },
  'sonada': { lat: 26.958, lng: 88.268, sources: [wiki('Sonada')] },
  'ghum': { lat: 27.009, lng: 88.250, sources: [wiki('Ghum railway station')] },
  'batasia': { lat: 27.016, lng: 88.249, sources: [wiki('Batasia Loop')] },
  'darjeeling': { lat: 27.0378, lng: 88.2630, timeline: [{ year: '1881', text: 'The railway reaches Darjeeling.' }, { year: '1999', text: 'DHR becomes a UNESCO World Heritage Site.' }], sources: [wiki('Darjeeling railway station')] },
  'tiger-hill': { lat: 26.997, lng: 88.284, sources: [wiki('Tiger Hill Darjeeling')] },
  'ghum-monastery': { lat: 27.005, lng: 88.252, sources: [wiki('Ghoom Monastery')] },
  'peace-pagoda': { lat: 27.030, lng: 88.255, sources: [wiki('Japanese Peace Pagoda Darjeeling')] },
  'hmi': { lat: 27.058, lng: 88.257, timeline: [{ year: '1953', text: 'Tenzing Norgay and Edmund Hillary climb Everest.' }, { year: '1954', text: 'The institute is founded in Darjeeling.' }], sources: [wiki('Himalayan Mountaineering Institute')] },
  'zoo': { lat: 27.058, lng: 88.255, sources: [wiki('Padmaja Naidu Himalayan Zoological Park')] },
  'happy-valley': { lat: 27.060, lng: 88.263, sources: [wiki('Happy Valley Tea Estate')] },
  'chowrasta': { lat: 27.044, lng: 88.267, sources: [wiki('Chowrasta Darjeeling')] },
  'observatory-hill': { lat: 27.047, lng: 88.268, folklore: ['Many believe the name Darjeeling comes from "Dorje Ling", the place of the thunderbolt, after a monastery that once stood on this hill.'], sources: [wiki('Observatory Hill Darjeeling')] },
  'ropeway': { lat: 27.063, lng: 88.259, sources: [wiki('Darjeeling Ropeway')] },
  'botanical-garden': { lat: 27.038, lng: 88.262, sources: [wiki('Lloyd Botanical Garden')] },
  'rock-garden': { lat: 27.020, lng: 88.270, sources: [wiki('Rock Garden Darjeeling')] }
};

// Distance in km between two places (straight line).
type Point = { lat?: number | null; lng?: number | null } | null | undefined;

export function distanceKm(a: Point, b: Point): number | null {
  if (a?.lat == null || b?.lat == null) return null;
  const R = 6371, toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR((b.lng ?? 0) - (a.lng ?? 0));
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
