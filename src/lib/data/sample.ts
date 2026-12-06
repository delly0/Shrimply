import { createMemoryRepository, type DecorationSeed, type StorageLike } from "./memory";
import type { DemoRepository } from "./repository";
import type { StoredAdventure } from "./adventures";
import type { ActivityItem, Hotspot, SectionSummary } from "./types";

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

const otherSummaries: SectionSummary[] = [
  { key: "memories", count: 12, blurb: "12 little moments kept" },
  { key: "notes", count: 1, blurb: "1 note waiting for you" },
  { key: "collections", count: 5, blurb: "5 collections growing" },
];

const otherActivity: ActivityItem[] = [
  { id: "n1", section: "notes", text: "A new little note was tucked away", at: "2026-12-04" },
  { id: "m1", section: "memories", text: "A picnic by the river was remembered", at: "2026-12-02" },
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
    otherSummaries,
    otherActivity,
    storage,
  });
}
