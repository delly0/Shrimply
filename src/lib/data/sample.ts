import type { SomewhereRepository } from "./repository";
import type { ActivityItem, SectionSummary, World } from "./types";

/** Entirely fictional demo content: safe to show publicly. */
const world: World = {
  name: "Our World",
  tagline: "A little world of our own.",
  season: "autumn",
  progress: {
    level: 3,
    xp: 240,
    xpForNextLevel: 400,
    decorationsUnlocked: 6,
    decorationsTotal: 8,
  },
  decorations: [
    { id: "d1", kind: "driftwood", name: "Old driftwood", x: 22, layer: "back", unlocked: true },
    { id: "d2", kind: "fern", name: "Curly fern", x: 12, layer: "mid", unlocked: true },
    { id: "d3", kind: "waterplant", name: "Ribbon grass", x: 40, layer: "mid", unlocked: true },
    { id: "d4", kind: "stone", name: "River stone", x: 60, layer: "front", unlocked: true },
    { id: "d5", kind: "moss", name: "Moss tuft", x: 78, layer: "front", unlocked: true },
    { id: "d6", kind: "mushroom", name: "Tiny mushrooms", x: 88, layer: "mid", unlocked: true },
    {
      id: "d7",
      kind: "pebbles",
      name: "Pebble path",
      x: 50,
      layer: "front",
      unlocked: false,
      unlockHint: "Complete a quest together",
    },
    {
      id: "d8",
      kind: "lantern",
      name: "Glass lantern",
      x: 68,
      layer: "back",
      unlocked: false,
      unlockHint: "Finish an adventure",
    },
  ],
  hotspots: [
    { id: "h1", section: "adventures", label: "Adventures", x: 22, y: 38 },
    { id: "h2", section: "memories", label: "Memories", x: 52, y: 62 },
    { id: "h3", section: "quests", label: "Quests", x: 80, y: 42 },
    { id: "h4", section: "notes", label: "Little Notes", x: 38, y: 24 },
    { id: "h5", section: "collections", label: "Collections", x: 70, y: 74 },
  ],
};

const summaries: SectionSummary[] = [
  { key: "adventures", count: 4, blurb: "4 things to look forward to" },
  { key: "memories", count: 12, blurb: "12 little moments kept" },
  { key: "quests", count: 2, blurb: "2 quests under way" },
  { key: "notes", count: 1, blurb: "1 note waiting for you" },
  { key: "collections", count: 5, blurb: "5 collections growing" },
];

const activity: ActivityItem[] = [
  { id: "a1", section: "notes", text: "A new little note was tucked away", at: "2026-12-04" },
  { id: "a2", section: "memories", text: "A picnic by the river was remembered", at: "2026-12-02" },
  { id: "a3", section: "quests", text: "“Try a new coffee shop” was completed", at: "2026-11-29" },
];

export function createSampleRepository(): SomewhereRepository {
  return {
    mode: "sample",
    async getWorld() {
      return structuredClone(world);
    },
    async getSectionSummaries() {
      return structuredClone(summaries);
    },
    async getRecentActivity(limit = 5) {
      return structuredClone(activity.slice(0, limit));
    },
  };
}
