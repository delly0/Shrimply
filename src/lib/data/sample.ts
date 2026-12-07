import { createMemoryRepository, type DecorationSeed, type StorageLike } from "./memory";
import type { DemoRepository } from "./repository";
import type { StoredAdventure } from "./adventures";
import type { ActivityItem, Album, Hotspot, Memory, SectionSummary } from "./types";

/** Entirely fictional demo content: safe to show publicly. */

const decorations: DecorationSeed[] = [
  { id: "d1", kind: "driftwood", name: "Old driftwood", x: 22, layer: "back", unlockAtXp: 0 },
  { id: "d2", kind: "fern", name: "Curly fern", x: 12, layer: "mid", unlockAtXp: 0 },
  { id: "d3", kind: "waterplant", name: "Ribbon grass", x: 40, layer: "mid", unlockAtXp: 20 },
  { id: "d4", kind: "stone", name: "River stone", x: 60, layer: "front", unlockAtXp: 60 },
  { id: "d5", kind: "moss", name: "Moss tuft", x: 78, layer: "front", unlockAtXp: 100 },
  { id: "d6", kind: "mushroom", name: "Tiny mushrooms", x: 88, layer: "mid", unlockAtXp: 150 },
  { id: "d7", kind: "pebbles", name: "Pebble path", x: 50, layer: "front", unlockAtXp: 250 },
  { id: "d8", kind: "lantern", name: "Glass lantern", x: 68, layer: "back", unlockAtXp: 400 },
];

const hotspots: Hotspot[] = [
  { id: "h1", section: "adventures", label: "Adventures", x: 22, y: 38 },
  { id: "h2", section: "memories", label: "Memories", x: 52, y: 62 },
  { id: "h3", section: "notes", label: "Little Notes", x: 38, y: 24 },
  { id: "h4", section: "collections", label: "Collections", x: 76, y: 52 },
];

const base = {
  description: "",
  link: "",
  notes: "",
  location: "",
  proposedDate: null,
  createdAt: "2026-10-01T00:00:00.000Z",
} as const;

const adventures: StoredAdventure[] = [
  {
    ...base,
    id: "a1",
    title: "Picnic by the river",
    category: "outdoors",
    status: "completed",
    questLevel: "curious",
    location: "Riverside gardens",
    description: "Sandwiches, a blanket and no phones.",
    completedDate: "2026-12-02",
  },
  {
    ...base,
    id: "a2",
    title: "Try a new coffee shop",
    category: "food",
    status: "completed",
    questLevel: "cosy",
    location: "The Little Roastery",
    completedDate: "2026-11-29",
  },
  {
    ...base,
    id: "a3",
    title: "Cook something completely new",
    category: "home",
    status: "completed",
    questLevel: "bold",
    description: "Homemade dumplings. Ugly, delicious.",
    completedDate: "2026-11-20",
  },
  {
    ...base,
    id: "a4",
    title: "Botanical gardens day",
    category: "day-trip",
    status: "completed",
    questLevel: "curious",
    location: "City Botanic Gardens",
    completedDate: "2026-11-08",
  },
  {
    ...base,
    id: "a5",
    title: "Pottery workshop",
    category: "creative",
    status: "completed",
    questLevel: null,
    completedDate: "2026-10-25",
  },
  {
    ...base,
    id: "a6",
    title: "Sunrise walk",
    category: "outdoors",
    status: "completed",
    questLevel: "cosy",
    completedDate: "2026-10-12",
  },
  {
    ...base,
    id: "a7",
    title: "Night markets",
    category: "food",
    status: "planned",
    questLevel: null,
    location: "Eat Street",
    proposedDate: "2026-12-13",
    notes: "Go hungry. Bring cash.",
    completedDate: null,
  },
  {
    ...base,
    id: "a8",
    title: "Make a terrarium together",
    category: "creative",
    status: "planned",
    questLevel: "curious",
    location: "Home",
    proposedDate: "2026-12-20",
    notes: "Need: jar, soil, moss, tiny fern.",
    completedDate: null,
  },
  {
    ...base,
    id: "a9",
    title: "Stargazing in the hills",
    category: "outdoors",
    status: "wishlist",
    questLevel: null,
    description: "Somewhere dark and quiet.",
    completedDate: null,
  },
  {
    ...base,
    id: "a10",
    title: "Weekend by the coast",
    category: "day-trip",
    status: "wishlist",
    questLevel: "bold",
    link: "https://example.com/coast",
    completedDate: null,
  },
  {
    ...base,
    id: "a11",
    title: "Ramen night",
    category: "food",
    status: "wishlist",
    questLevel: "cosy",
    completedDate: null,
  },
];

const albums: Album[] = [
  { id: "al1", name: "Little trips", description: "Days out and short escapes." },
  { id: "al2", name: "Home days", description: "Slow days, tea and blankets." },
  { id: "al3", name: "Firsts", description: "The first time for all sorts of things." },
];

const memory = (
  m: Partial<Memory> & Pick<Memory, "id" | "title" | "date" | "caption" | "art">,
): Memory => ({
  body: "",
  location: "",
  tags: [],
  albumId: null,
  adventureId: null,
  photos: [],
  createdAt: `${m.date}T09:00:00.000Z`,
  ...m,
});

const memories: Memory[] = [
  memory({
    id: "m1",
    title: "Picnic by the river",
    date: "2026-12-02",
    caption: "No phones. Ants, though.",
    art: "leaf",
    location: "Riverside gardens",
    tags: ["picnic", "river"],
    albumId: "al1",
    adventureId: "a1",
    body: "We found a spot under the big fig tree and stayed until the light went gold. The sandwiches were squashed and perfect. Next time: a bigger blanket, and something for the ants.",
  }),
  memory({
    id: "m2",
    title: "A very good flat white",
    date: "2026-11-29",
    caption: "Found the new favourite.",
    art: "mug",
    location: "The Little Roastery",
    tags: ["coffee"],
    albumId: "al1",
    adventureId: "a2",
    body: "Tiny place, six stools, the kind of barista who remembers your order by the second visit. We sat in the window and watched the rain not quite arrive.",
  }),
  memory({
    id: "m3",
    title: "Ugly dumplings",
    date: "2026-11-20",
    caption: "Delicious. Do not look at them.",
    art: "pot",
    tags: ["cooking", "home"],
    albumId: "al2",
    adventureId: "a3",
    body: "Folding dumplings turned out to be a skill. Ours looked like small, confused clouds. They tasted wonderful anyway, and we ate far too many.",
  }),
  memory({
    id: "m4",
    title: "Glasshouse day",
    date: "2026-11-08",
    caption: "So many ferns.",
    art: "fern",
    location: "City Botanic Gardens",
    tags: ["plants", "gardens"],
    albumId: "al1",
    adventureId: "a4",
    body: "The fern house was warm and dripping and smelled like rain. We took notes on terrarium ideas and then forgot to leave.",
  }),
  memory({
    id: "m5",
    title: "Our first wobbly bowl",
    date: "2026-10-25",
    caption: "Slightly lopsided, entirely ours.",
    art: "jar",
    tags: ["pottery", "first"],
    albumId: "al3",
    body: "Clay everywhere. Mine collapsed twice. The finished bowl leans a little to the left, which we have decided is its personality.",
  }),
  memory({
    id: "m6",
    title: "Rainy Sunday",
    date: "2026-10-18",
    caption: "A blanket fort and a very long film.",
    art: "moon",
    tags: ["cosy", "rainy-day"],
    albumId: "al2",
    body: "The kind of day you don't plan, and remember most. Tea, blankets, and a film neither of us finished.",
  }),
  memory({
    id: "m7",
    title: "Sunrise from the hill",
    date: "2026-10-12",
    caption: "Worth the alarm.",
    art: "sun",
    location: "Mount Coot-tha lookout",
    tags: ["sunrise", "walk"],
    albumId: "al1",
    adventureId: "a6",
  }),
  memory({
    id: "m8",
    title: "Tiny new shrimp",
    date: "2026-10-04",
    caption: "Smaller than a grain of rice.",
    art: "shell",
    tags: ["shrimp", "tank"],
    albumId: "al3",
    body: "Spotted three of them clinging to the moss. We pretended not to hover for the rest of the evening.",
  }),
];

const otherSummaries: SectionSummary[] = [
  { key: "notes", count: 1, blurb: "1 note waiting for you" },
  { key: "collections", count: 5, blurb: "5 collections growing" },
];

const otherActivity: ActivityItem[] = [
  { id: "n1", section: "notes", text: "A new little note was tucked away", at: "2026-12-04" },
];

/**
 * The demo repository. Without `storage` it is a fresh, read-friendly copy of the
 * seed (used for server rendering). With `storage` (the browser's localStorage)
 * each visitor gets their own private sandbox that survives reloads.
 */
export function createSampleRepository(storage?: StorageLike): DemoRepository {
  return createMemoryRepository({
    mode: "sample",
    world: { name: "Our World", tagline: "A little world of our own.", season: "autumn" },
    decorations,
    hotspots,
    adventures,
    memories,
    albums,
    otherSummaries,
    otherActivity,
    storage,
  });
}
