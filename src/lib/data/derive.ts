import type {
  ActivityItem,
  Adventure,
  Decoration,
  Hotspot,
  Memory,
  Season,
  SectionSummary,
  Terrarium,
  World,
} from "./types";
import { buildDecorations, progressFor } from "./world";

/**
 * Everything the home screen shows is worked out from the adventures and memories,
 * never stored. Both the local and the Supabase repository use these, so they agree.
 */

export interface WorldBase {
  world: { name: string; tagline: string; season: Season };
  decorations: Decoration[];
  hotspots: Hotspot[];
}

export function deriveWorld(base: WorldBase, memories: Memory[], terrarium: Terrarium): World {
  return {
    ...base.world,
    terrarium,
    progress: progressFor(memories),
    decorations: buildDecorations(structuredClone(base.decorations), memories),
    hotspots: structuredClone(base.hotspots),
  };
}

export function deriveSummaries(
  adventures: Pick<Adventure, "status">[],
  memoryCount: number,
  others: SectionSummary[],
): SectionSummary[] {
  const open = adventures.filter((a) => a.status !== "completed").length;
  const adventuresBlurb =
    open === 0
      ? "Nothing planned yet — add something to look forward to"
      : `${open} ${open === 1 ? "thing" : "things"} to look forward to`;
  const memoriesBlurb =
    memoryCount === 0
      ? "No memories yet — keep the first one"
      : `${memoryCount} little ${memoryCount === 1 ? "moment" : "moments"} kept`;
  return [
    { key: "adventures", count: open, blurb: adventuresBlurb },
    { key: "memories", count: memoryCount, blurb: memoriesBlurb },
    ...structuredClone(others),
  ];
}

export function deriveActivity(
  adventures: Pick<Adventure, "id" | "title" | "status" | "completedDate">[],
  memories: Pick<Memory, "id" | "title" | "date">[],
  others: ActivityItem[],
  limit: number,
): ActivityItem[] {
  const done: ActivityItem[] = adventures
    .filter((a) => a.status === "completed" && a.completedDate)
    .map((a) => ({
      id: `act_${a.id}`,
      section: "adventures" as const,
      text: `“${a.title}” was completed`,
      at: a.completedDate as string,
    }));
  const kept: ActivityItem[] = memories.map((m) => ({
    id: `act_${m.id}`,
    section: "memories" as const,
    text: `“${m.title}” was kept as a memory`,
    at: m.date,
  }));
  return structuredClone(
    [...done, ...kept, ...others].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit),
  );
}

/** Newest first by the day it happened, then by when it was kept. */
export const byNewest = (
  a: Pick<Memory, "date" | "createdAt">,
  b: Pick<Memory, "date" | "createdAt">,
) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1);
