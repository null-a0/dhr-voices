// VOICES FROM THE ARCHIVE: real first-hand accounts of the railway from public-domain books.
// Every `text` is copied word for word from the original (only line breaks removed). These are the
// writer's own impressions and numbers, so they are shown as a historic account, not as verified facts.
// To add one: quote it exactly, link the source, and list the places it belongs to.

export interface ArchiveVoice {
  id: string;
  /** Places whose page shows this account. */
  placeIds: string[];
  author: string;
  work: string;
  /** When the journey took place. */
  when: string;
  /** One line of context, written for this app. */
  context: string;
  /** The writer's exact words. */
  text: string;
  sourceUrl: string;
}

const TWAIN = {
  author: "Mark Twain",
  work: "Following the Equator (1897), chapters LV–LVI",
  when: "February 1896",
  sourceUrl: "https://www.gutenberg.org/ebooks/2895",
};

export const ARCHIVE_VOICES: ArchiveVoice[] = [
  {
    ...TWAIN,
    id: "twain-little-cars",
    placeIds: ["siliguri-jn", "siliguri-town", "njp", "sukna"],
    context:
      "Twain changes from the big train to the little hill train at the foot of the mountains.",
    text: "Some time during the forenoon, approaching the mountains, we changed from the regular train to one composed of little canvas-sheltered cars that skimmed along within a foot of the ground and seemed to be going fifty miles an hour when they were really making about twenty. Each car had seating capacity for half-a-dozen persons; and when the curtains were up one was substantially out of doors, and could see everywhere, and get all the breeze, and be luxuriously comfortable. It was not a pleasure excursion in name only, but in fact.",
  },
  {
    ...TWAIN,
    id: "twain-tiger-telegram",
    placeIds: ["sukna", "rongtong"],
    context:
      "A tall tale Twain heard about a little jungle station at the foot of the hills. He tells it as a story, not as a record.",
    text: "After a while we stopped at a little wooden coop of a station just within the curtain of the sombre jungle, a place with a deep and dense forest of great trees and scrub and vines all about it. The royal Bengal tiger is in great force there, and is very bold and unconventional. From this lonely little station a message once went to the railway manager in Calcutta: “Tiger eating station-master on front porch; telegraph instructions.”",
  },
  {
    ...TWAIN,
    id: "twain-ought-to-take-a-week",
    placeIds: ["sukna", "rongtong", "tindharia"],
    context: "The climb begins.",
    text: "The railway journey up the mountain is forty miles, and it takes eight hours to make it. It is so wild and interesting and exciting and enchanting that it ought to take a week.",
  },
  {
    ...TWAIN,
    id: "twain-charmingly-crooked",
    placeIds: ["tindharia", "gayabari", "mahanadi"],
    context: "On the loops and curves of the line.",
    text: "The road is infinitely and charmingly crooked. It goes winding in and out under lofty cliffs that are smothered in vines and foliage, and around the edges of bottomless chasms…",
  },
  {
    ...TWAIN,
    id: "twain-region-of-clouds",
    placeIds: ["kurseong", "mahanadi", "tung"],
    context: "Looking back down at the plains from high on the line.",
    text: "By and by we were well up in the region of the clouds, and from that breezy height we looked down and afar over a wonderful picture—the Plains of India, stretching to the horizon, soft and fair, level as a floor, shimmering with heat, mottled with cloud-shadows, and cloven with shining rivers.",
  },
  {
    ...TWAIN,
    id: "twain-thick-cloud",
    placeIds: ["sonada", "ghum", "batasia"],
    context: "Over the top of the line and down into Darjeeling.",
    text: "At an elevation of 6,000 feet we entered a thick cloud, and it shut out the world and kept it shut out. We climbed 1,000 feet higher, then began to descend, and presently got down to Darjeeling, which is 6,000 feet above the level of the Plains.",
  },
  {
    ...TWAIN,
    id: "twain-kinchinjunga",
    placeIds: ["darjeeling", "observatory-hill", "chowrasta", "tiger-hill"],
    context: "Waiting to see Kanchenjunga, which Twain spells Kinchinjunga.",
    text: "I was told by a resident that the summit of Kinchinjunga is often hidden in the clouds, and that sometimes a tourist has waited twenty-two days and then been obliged to go away without a sight of it.",
  },
  {
    ...TWAIN,
    id: "twain-hand-car",
    placeIds: ["ghum", "batasia", "darjeeling"],
    context:
      "For the way down, Twain rides the train to the summit and then coasts down the line in a small open car with no engine.",
    text: "We traveled up hill by the regular train five miles to the summit, then changed to a little canvas-canopied hand-car for the 35-mile descent. It was the size of a sleigh, it had six seats and was so low that it seemed to rest on the ground. It had no engine or other propelling power, and needed none to help it fly down those steep inclines.",
  },
  {
    ...TWAIN,
    id: "twain-most-enjoyable-day",
    placeIds: ["ghum", "darjeeling", "kurseong", "siliguri-jn"],
    context: "How Twain remembered the ride down.",
    text: "That was the most enjoyable day I have spent in the earth. For rousing, tingling, rapturous pleasure there is no holiday trip that approaches the bird-flight down the Himalayas in a hand-car. It has no fault, no blemish, no lack, except that there are only thirty-five miles of it instead of five hundred.",
  },
];

export const archiveVoicesFor = (placeId: string) =>
  ARCHIVE_VOICES.filter((voice) => voice.placeIds.includes(placeId));
