// ─────────────────────────────────────────────────────────────
// PLACES: every DHR station + Darjeeling sites.
// `story`  = the heritage story (English, original text written for this app).
// `facts`  = the ONLY facts the AI is allowed to use for this place.
// Altitudes: IRCTC station table (feet → metres) / Wikipedia. Distances: km from New Jalpaiguri.
// ⚠ Before the event, double-check facts with a local guide or the DHR museum.
// ─────────────────────────────────────────────────────────────

export const STATIONS = [
  {
    id: 'njp', name: 'New Jalpaiguri', hi: 'न्यू जलपाईगुड़ी', km: 0, alt: 146, type: 'station',
    story: `This is where the climb begins. New Jalpaiguri sits on the flat plains of North Bengal, at about 146 metres above sea level. Big broad-gauge trains from Kolkata and Delhi arrive here, and beside them waits something much smaller: the toy train, running on tracks just two feet apart. Over the next 87 kilometres, this little train will climb more than two thousand metres, through forests, tea gardens and clouds, all the way to Ghum, the highest railway station in India. Look at the narrow track and imagine the hills ahead.`,
    facts: ['Starting point of the Darjeeling Himalayan Railway (DHR) today', 'Altitude about 146 m', 'Line is 2 ft (610 mm) narrow gauge', 'About 87.5 km to Darjeeling', 'The line climbs to Ghum at 2,258 m']
  },
  {
    id: 'siliguri-town', name: 'Siliguri Town', hi: 'सिलीगुड़ी टाउन', km: 2.4, alt: 152, type: 'station',
    story: `Siliguri Town station sits right inside the busy city. Siliguri grew as the gateway to the hills: roads and rails from here lead to Darjeeling, Sikkim, Nepal and Bhutan. For more than a century, tea chests, travellers, traders and students have passed through this corner of Bengal on their way up or down the mountains. The toy train still rolls slowly past markets and homes here, sharing the town with cycle rickshaws and buses.`,
    facts: ['One of the 13 DHR stations', 'Inside Siliguri city, altitude about 152 m', 'Siliguri is a gateway to Darjeeling, Sikkim, Nepal and Bhutan']
  },
  {
    id: 'siliguri-jn', name: 'Siliguri Junction', hi: 'सिलीगुड़ी जंक्शन', km: 7.4, alt: 152, type: 'station',
    story: `In 1878 a broad-gauge railway connected Calcutta with Siliguri. But the journey up to Darjeeling still meant days on carts and ponies. In 1879, Franklin Prestage began building a light, two-foot-gauge railway up the mountains. Engineers followed the old Hill Cart Road, and instead of tunnels they used loops and zig-zags to gain height. Siliguri was the original starting point of this line, the place where an idea to carry people into the Himalaya by steam became real.`,
    facts: ['A broad-gauge railway connected Calcutta to Siliguri in 1878', 'Construction of the DHR was started by Franklin Prestage in 1879', 'The line follows the Hill Cart Road', 'Uses loops and zig-zags to gain height', 'Siliguri was the original starting point']
  },
  {
    id: 'sukna', name: 'Sukna', hi: 'सुकना', km: 17.5, alt: 162, type: 'station',
    story: `Sukna is where the plains end and the mountains begin. The station opened in August 1880. Just after Sukna, the track leaves the flat land and starts climbing into thick forest, the Mahananda Wildlife Sanctuary, home to elephants, deer and many birds. Passengers often feel the air change here, cooler and greener. Between Sukna and Tindharia the train meets one of its clever tricks: a Z-reverse, where it runs forward, stops, and backs up the next slope to climb higher.`,
    facts: ['Station opened in August 1880', 'Transition from plains to wooded slopes', 'Line passes through Mahananda Wildlife Sanctuary', 'Z-reverse between Sukna and Tindharia']
  },
  {
    id: 'rongtong', name: 'Rongtong', hi: 'रंगटंग', km: 25.1, alt: 428, type: 'station',
    story: `Rongtong, about 428 metres up, is where the real climb begins. Mountains are too steep for an ordinary railway, so the DHR's builders used two tricks. A loop lets the train circle around and cross over its own track to gain height. A zig-zag, or reverse, sends the train forward up one slope, then backwards up the next, like walking up a staircase sideways. The railway uses six zig-zags and three loops today. Watch the driver and the guard work together at each reverse.`,
    facts: ['Altitude about 428 m', 'The DHR uses six zig-zags and three loops (originally five loops)', 'At a zig-zag the train runs forward, stops and reverses up the next slope']
  },
  {
    id: 'tindharia', name: 'Tindharia', hi: 'तिनधरिया', km: 37.2, alt: 860, type: 'station',
    story: `By March 1880 the line had reached Tindharia, about 860 metres up. Tindharia is the railway's workshop town, where engines and coaches have long been repaired by skilled local hands. Nearby is Agony Point, one of the tightest loops on the line, where the train bends so sharply you can almost see its own tail. These hills are fragile: in 2010 a landslide here cut the line between Siliguri and Kurseong for years. Each time, railway workers came back and rebuilt the track.`,
    facts: ['Line completed up to Tindharia in March 1880', 'Altitude about 860 m', 'Site of the DHR railway workshop', 'Agony Point loop is nearby', 'A 2010 landslide at Tindharia suspended Siliguri–Kurseong services for years']
  },
  {
    id: 'gayabari', name: 'Gayabari', hi: 'गयाबाड़ी', km: 43.6, alt: 1102, type: 'station',
    story: `Gayabari is a small hillside station at about 1,100 metres. Here the train runs right beside the road, and the slopes around are covered with tea bushes and forest. Small stations like this were lifelines: they carried rice, letters, school children and tea from the gardens. Life here moves with the seasons: the first flush of tea in spring, heavy monsoon rains in summer, and clear blue skies in autumn when the mountains appear.`,
    facts: ['Altitude about 1,102 m', 'Small hillside station beside the road', 'Surrounded by tea gardens and forest']
  },
  {
    id: 'mahanadi', name: 'Mahanadi', hi: 'महानदी', km: 49.5, alt: 1256, type: 'station',
    story: `At Mahanadi, about 1,256 metres up, the train often rolls into the clouds. On many days mist drifts across the track and the hills disappear and reappear like a painting. The little engine works hard on this steep section, and the sound of its horn echoes off the slopes. For the people who live along the line, that sound has marked the hours of the day for generations.`,
    facts: ['Altitude about 1,256 m', 'Small station between Gayabari and Kurseong', 'Often misty']
  },
  {
    id: 'kurseong', name: 'Kurseong', hi: 'कर्सियांग', km: 56.9, alt: 1483, type: 'station',
    story: `Kurseong, about 1,483 metres up, is the heart of the railway. The DHR's headquarters are here, and the station opened in August 1880. Just above the station, the train does something remarkable: it runs straight through the bazaar, inches from shops, fruit stalls and people. Shopkeepers pull back their goods, children wave, and life simply makes way. The steam-hauled Red Panda service runs between Darjeeling and Kurseong. Kurseong's name is often said to mean the land of white orchids.`,
    facts: ['Altitude about 1,483 m', 'Headquarters of the DHR', 'Station opened in August 1880', 'Above the station the train runs through the bazaar', 'Steam-hauled Red Panda service runs Darjeeling–Kurseong']
  },
  {
    id: 'tung', name: 'Tung', hi: 'टुंग', km: 65, alt: 1724, type: 'station',
    story: `Tung is a quiet station at about 1,724 metres. Tall trees line the track, and small homes cling to the hillside above and below the road. From here the air is properly cool, even in summer, and on clear mornings the valleys below fill with white cloud. The toy train is part of everyday life in villages like Tung: people step across its tracks to get to school, to work and to the market.`,
    facts: ['Altitude about 1,724 m', 'Small station between Kurseong and Sonada']
  },
  {
    id: 'sonada', name: 'Sonada', hi: 'सोनादा', km: 73, alt: 1997, type: 'station',
    story: `Sonada sits at almost 2,000 metres, on the main highway to Darjeeling. The road and the railway cross each other again and again on this stretch, so buses, jeeps and the toy train share the same hillside. Sonada is a small town, but it feels like the gateway to the high ridge: from here the line climbs its last few hundred metres to Ghum, the highest point of the whole journey.`,
    facts: ['Altitude about 1,997 m', 'Located on the Siliguri–Darjeeling highway', 'Road and railway cross many times']
  },
  {
    id: 'ghum', name: 'Ghum', hi: 'घूम', km: 82, alt: 2258, type: 'station',
    story: `Welcome to Ghum, the highest railway station in India, at 2,258 metres above sea level. From the plains at New Jalpaiguri, the little train has climbed more than two thousand metres to reach this ridge. Ghum is often wrapped in mist, and on cold mornings you can see your breath on the platform. The station has a DHR museum with old photographs, tools and stories of the railway. Just nearby stands the Ghum Monastery, and from here the line gently descends to Batasia Loop and Darjeeling.`,
    facts: ['Highest railway station in India, 2,258 m', 'DHR museum at Ghum', 'Ghum Monastery is nearby', 'After Ghum the line descends to Batasia Loop and Darjeeling', 'Daily joy-ride trains run between Darjeeling and Ghum']
  },
  {
    id: 'batasia', name: 'Batasia Loop', hi: 'बतासिया लूप', km: 84.5, alt: null, type: 'station',
    story: `Batasia Loop is a spiral where the train circles a beautiful garden and passes over its own track to manage the steep slope between Ghum and Darjeeling. At its centre stands the Gorkha War Memorial, honouring Gorkha soldiers who gave their lives for the country. On a clear day, the snowy peaks of Kanchenjunga rise behind the loop. The joy-ride train stops here so travellers can take photographs: it is one of the most famous views in all of India.`,
    facts: ['A spiral loop between Ghum and Darjeeling', 'Gorkha War Memorial at the centre', 'View of Kanchenjunga on clear days', 'Joy-ride train stops here for photographs']
  },
  {
    id: 'darjeeling', name: 'Darjeeling', hi: 'दार्जिलिंग', km: 87.5, alt: 2073, type: 'station',
    story: `This is Darjeeling, the end of the line, at 2,073 metres. The railway was built between 1879 and 1881, and it changed this hill town forever, bringing travellers, schools, tea trade and holiday-makers. Today the Darjeeling Himalayan Railway is a UNESCO World Heritage Site. Some trains are still pulled by British-built B-class steam engines, puffing smoke just as they did over a century ago. Step off the train, breathe the cold air, and look for Kanchenjunga above the town.`,
    facts: ['Altitude 2,073 m', 'Railway built between 1879 and 1881', 'DHR is a UNESCO World Heritage Site', 'Vintage British-built B-class steam locomotives still run', 'Kanchenjunga is visible on clear days']
  }
];

export const SITES = [
  {
    id: 'tiger-hill', name: 'Tiger Hill', hi: 'टाइगर हिल', type: 'site',
    story: `Long before sunrise, jeeps wind up the road to Tiger Hill, the highest point near Darjeeling. Hundreds of people wait in the cold dark, wrapped in shawls, holding cups of hot tea. Then the first light touches the summit of Kanchenjunga, turning it pink, then gold, while the valleys below are still asleep. On very clear days, people say you can even spot Mount Everest far away on the horizon. It is a moment that makes strangers cheer together.`,
    facts: ['Highest viewpoint near Darjeeling', 'Famous for sunrise over Kanchenjunga', 'Mount Everest can be seen on very clear days']
  },
  {
    id: 'ghum-monastery', name: 'Ghum Monastery', hi: 'घूम मठ', type: 'site',
    story: `Close to Ghum station stands the Ghum Monastery, also called Yiga Choeling, one of the oldest Buddhist monasteries in the Darjeeling hills. Inside, butter lamps glow in front of a large statue of Maitreya, the future Buddha. Prayer flags flutter outside, carrying prayers on the wind, and the sound of chanting drifts through the mist. Visitors are welcome to sit quietly, spin the prayer wheels clockwise and listen.`,
    facts: ['Also called Yiga Choeling', 'Near Ghum station', 'One of the oldest monasteries in the area', 'Houses a large statue of Maitreya Buddha']
  },
  {
    id: 'peace-pagoda', name: 'Peace Pagoda', hi: 'शांति स्तूप', type: 'site',
    story: `On a quiet hillside in Darjeeling stands the white Peace Pagoda, built by the Japanese Buddhist order Nipponzan Myohoji, which has built peace pagodas around the world. Next to it is the Japanese Temple, where the steady beat of drums and chanting fills the prayer hall. Visitors are welcome to join. From the pagoda's terrace, the town and the mountains spread out below. It was built with one simple wish: peace for everyone.`,
    facts: ['White Peace Pagoda in Darjeeling', 'Built by the Japanese Buddhist order Nipponzan Myohoji', 'Japanese Temple next to it with drum prayers']
  },
  {
    id: 'hmi', name: 'Himalayan Mountaineering Institute', hi: 'हिमालयन पर्वतारोहण संस्थान', type: 'site',
    story: `In 1953, Tenzing Norgay and Edmund Hillary became the first people to stand on top of Mount Everest. Tenzing lived in Darjeeling, and the very next year the Himalayan Mountaineering Institute was founded here to train new climbers. Tenzing himself trained students. Its museum displays old ropes, boots, oxygen equipment and stories of great climbs. Many young people from these hills have grown up dreaming of the peaks they could see from their own windows.`,
    facts: ['Founded in 1954 in Darjeeling', 'Founded after Tenzing Norgay and Edmund Hillary climbed Everest in 1953', 'Tenzing Norgay lived in Darjeeling and trained students', 'Has a mountaineering museum']
  },
  {
    id: 'zoo', name: 'Himalayan Zoological Park', hi: 'हिमालयन चिड़ियाघर', type: 'site',
    story: `The Padmaja Naidu Himalayan Zoological Park is one of the highest zoos in India. It specialises in animals of the high Himalaya: red pandas, snow leopards and Himalayan wolves. The zoo is known for its conservation breeding of red pandas and snow leopards, helping protect animals that are rare in the wild. If you are lucky, you will see a red panda curled up in a tree, its striped tail hanging down like a scarf.`,
    facts: ['Full name: Padmaja Naidu Himalayan Zoological Park', 'One of the highest-altitude zoos in India', 'Known for conservation breeding of red pandas and snow leopards']
  },
  {
    id: 'happy-valley', name: 'Happy Valley Tea Estate', hi: 'हैप्पी वैली टी एस्टेट', type: 'site',
    story: `Darjeeling tea is famous all over the world, and Happy Valley Tea Estate is one of the oldest tea gardens near the town. On the steep green slopes, tea pluckers, mostly women, pick just two leaves and a bud by hand, filling the baskets on their backs. In the factory, the leaves are withered, rolled, dried and sorted. Every cup of Darjeeling tea begins with these hands and these hills.`,
    facts: ['One of the oldest tea estates near Darjeeling town', 'Tea is plucked by hand, "two leaves and a bud"', 'Visitors can see how tea is processed']
  },
  {
    id: 'chowrasta', name: 'Chowrasta & The Mall', hi: 'चौरास्ता और माल', type: 'site',
    story: `Chowrasta means a meeting of four roads, and it is the open square at the heart of Darjeeling. Everyone ends up here: families eating momos, friends sipping tea, children riding ponies, and older people reading newspapers on the benches. A statue of Bhanubhakta Acharya, the beloved Nepali poet, stands here. On clear days, the square looks straight out at Kanchenjunga.`,
    facts: ['Chowrasta means "meeting of four roads"', 'Main public square of Darjeeling, connected to the Mall', 'Statue of Nepali poet Bhanubhakta Acharya']
  },
  {
    id: 'observatory-hill', name: 'Observatory Hill & Mahakal Temple', hi: 'ऑब्ज़र्वेटरी हिल और महाकाल मंदिर', type: 'site',
    story: `Above Chowrasta rises Observatory Hill, covered in thousands of colourful prayer flags. At the top is the Mahakal Temple, a rare place where Hindu and Buddhist worshippers pray side by side, ringing bells and lighting lamps together. Many believe the name Darjeeling comes from Dorje Ling, the place of the thunderbolt, a monastery that once stood on this hill. Watch out for the monkeys: they love snacks!`,
    facts: ['Hill above Chowrasta covered with prayer flags', 'Mahakal Temple is shared by Hindu and Buddhist worshippers']
  },
  {
    id: 'ropeway', name: 'Darjeeling Ropeway', hi: 'दार्जिलिंग रोपवे', type: 'site',
    story: `From the edge of town, small cable cars glide down into the Rangeet Valley. As you float over the slopes, tea gardens spread below in neat green rows, and tiny figures of pluckers move between the bushes. Rivers shine far below, and the mountains rise all around. It is a gentle, quiet ride, and one of the best ways to understand just how steep this land is, and how hard it was to build a railway here.`,
    facts: ['Cable car from Darjeeling into the Rangeet Valley', 'Passes over tea gardens']
  },
  {
    id: 'botanical-garden', name: 'Lloyd Botanical Garden', hi: 'लॉयड वनस्पति उद्यान', type: 'site',
    story: `Lloyd Botanical Garden sits on a hillside just below the town. The land was given by a man named William Lloyd in the 1870s, and today the garden is home to orchids, rhododendrons, ferns and plants from the Himalayan forests. It is a peaceful place to walk, far from the traffic, with birds calling from the trees and the town rising above.`,
    facts: ['Land donated by William Lloyd', 'Established in the 1870s', 'Orchids, rhododendrons and Himalayan plants']
  },
  {
    id: 'rock-garden', name: 'Rock Garden', hi: 'रॉक गार्डन', type: 'site',
    story: `A winding road drops steeply from Darjeeling to the Rock Garden, built into the rocky hillside around a waterfall. Stone steps, small bridges and terraces of flowers climb beside the falling water. Local families come here for picnics, and visitors sometimes dress up in traditional clothes for photographs. The road down is an adventure of its own, with hairpin bends through tea gardens.`,
    facts: ['Terraced garden built around a waterfall below Darjeeling', 'Popular picnic spot']
  }
];

import { EXTRA, GENERAL_SOURCES } from './places-extra.js';
for (const p of [...STATIONS, ...SITES]) Object.assign(p, { folklore: [], timeline: [], sources: [], ...(EXTRA[p.id] || {}) }, { sources: [...((EXTRA[p.id] || {}).sources || []), ...GENERAL_SOURCES] });
export const PLACES = [...STATIONS, ...SITES];

// Places added by the community (approved by the admin). Loaded from Firestore at start-up; ids start with "c-".
// They have no verified fact list: their "story" is the visitor's description, reviewed by the admin.
export const COMMUNITY_PLACES = [];
export function setCommunityPlaces(list) {
  COMMUNITY_PLACES.length = 0;
  for (const c of list) {
    COMMUNITY_PLACES.push({
      id: c.id, name: c.name, type: 'community', community: true,
      story: c.translations?.en || c.description, storyLang: c.translations?.en ? 'en' : c.lang || 'en',
      translations: c.translations || {}, lat: c.lat ?? null, lng: c.lng ?? null,
      facts: [], folklore: [], timeline: [], sources: []
    });
  }
}
export const allPlaces = () => [...PLACES, ...COMMUNITY_PLACES];
export const byId = (id) => PLACES.find((p) => p.id === id) || COMMUNITY_PLACES.find((p) => p.id === id);

// Built-in answers for "Ask the Guide" when the AI is offline.
export const FAQ = [
  { q: ['zig', 'reverse', 'backward', 'back'], a: 'On steep slopes the train uses zig-zags: it runs forward, stops, then reverses up the next slope. The DHR uses six zig-zags and three loops to climb.' },
  { q: ['loop', 'circle', 'batasia', 'agony'], a: 'A loop lets the train circle and cross over its own track to gain or lose height. Batasia Loop near Darjeeling and Agony Point near Tindharia are the most famous.' },
  { q: ['highest', 'ghum', 'altitude', 'height'], a: 'Ghum, at 2,258 metres, is the highest railway station in India.' },
  { q: ['built', 'old', 'history', 'when', 'start'], a: 'The railway was built between 1879 and 1881. Construction was started by Franklin Prestage in 1879.' },
  { q: ['unesco', 'heritage'], a: 'The Darjeeling Himalayan Railway is a UNESCO World Heritage Site.' },
  { q: ['gauge', 'track', 'wide', 'toy'], a: 'The track is only 2 feet (610 mm) wide, which is why people call it the toy train.' },
  { q: ['steam', 'engine', 'locomotive'], a: 'Some trains are still pulled by vintage British-built B-class steam engines. Diesel engines handle most regular services.' },
  { q: ['long', 'distance', 'km', 'far'], a: 'The line is about 87 km from New Jalpaiguri to Darjeeling.' },
  { q: ['tea'], a: 'Darjeeling tea is plucked by hand, "two leaves and a bud". Happy Valley is one of the oldest tea estates near town.' },
  { q: ['kanchenjunga', 'mountain', 'everest', 'sunrise'], a: 'Kanchenjunga is visible from Batasia Loop, Chowrasta and Tiger Hill on clear days. Tiger Hill is famous for sunrise.' }
];
