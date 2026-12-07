import { NotFoundError, ValidationError } from "./errors";
import { progressFromXp } from "./progress";
import {
  type StoredAdventure,
  adventureToInput,
  emptyAdventureInput,
  validateAdventureInput,
  withXp,
  xpFor,
} from "./adventures";
import {
  emptyMemoryInput,
  memoryToInput,
  validateAlbumInput,
  validateMemoryInput,
} from "./memories";
import type { DemoRepository } from "./repository";
import type {
  ActivityItem,
  Album,
  CompletionResult,
  Decoration,
  Hotspot,
  Memory,
  MemoryInput,
  Season,
  SectionSummary,
} from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type DecorationSeed = Omit<Decoration, "unlocked" | "unlockHint">;

export interface MemoryRepositoryOptions {
  mode: "sample" | "live";
  world: { name: string; tagline: string; season: Season };
  decorations: DecorationSeed[];
  hotspots: Hotspot[];
  adventures: StoredAdventure[];
  memories: Memory[];
  albums: Album[];
  /** Summaries and activity for sections that aren't built yet. */
  otherSummaries: SectionSummary[];
  otherActivity: ActivityItem[];
  /** When given, changes are saved here (e.g. localStorage in demo mode). */
  storage?: StorageLike;
  storageKey?: string;
}

const clone = <T>(v: T): T => structuredClone(v);

function newId(prefix: string): string {
  const c = globalThis.crypto;
  const rand =
    c && "randomUUID" in c ? c.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";

function isStoredAdventureList(v: unknown): v is StoredAdventure[] {
  return (
    Array.isArray(v) &&
    v.every(
      (a) =>
        isObject(a) &&
        typeof a.id === "string" &&
        typeof a.title === "string" &&
        typeof a.status === "string" &&
        typeof a.category === "string",
    )
  );
}

function isMemoryList(v: unknown): v is Memory[] {
  return (
    Array.isArray(v) &&
    v.every(
      (m) =>
        isObject(m) &&
        typeof m.id === "string" &&
        typeof m.title === "string" &&
        typeof m.date === "string" &&
        Array.isArray(m.tags) &&
        Array.isArray(m.photos),
    )
  );
}

function isAlbumList(v: unknown): v is Album[] {
  return (
    Array.isArray(v) &&
    v.every((a) => isObject(a) && typeof a.id === "string" && typeof a.name === "string")
  );
}

/**
 * An in-memory repository. Adventures, memories and albums are the only mutable
 * state. Everything else (XP, level, unlocked decorations, summaries, activity)
 * is derived from them on read, so nothing can drift out of sync.
 */
export function createMemoryRepository(opts: MemoryRepositoryOptions): DemoRepository {
  const key = opts.storageKey ?? "shrimply:demo:v1";
  let adventures: StoredAdventure[] = clone(opts.adventures);
  let memories: Memory[] = clone(opts.memories);
  let albums: Album[] = clone(opts.albums);
  let saveFailed = false;
  const listeners = new Set<() => void>();

  const notify = () => listeners.forEach((l) => l());

  const persist = () => {
    if (!opts.storage) return;
    try {
      opts.storage.setItem(key, JSON.stringify({ adventures, memories, albums }));
      saveFailed = false;
    } catch {
      // Storage can be full or blocked (private windows). The app keeps working in
      // memory for this visit, and callers can check `saveFailed` to say so.
      saveFailed = true;
    }
  };

  const commit = () => {
    persist();
    notify();
  };

  const totalXp = (list: StoredAdventure[] = adventures) =>
    list.filter((a) => a.status === "completed").reduce((sum, a) => sum + xpFor(a), 0);

  const decorationsAt = (xp: number): Decoration[] =>
    opts.decorations.map((d) => {
      const unlocked = xp >= d.unlockAtXp;
      return {
        ...d,
        unlocked,
        unlockHint: unlocked ? undefined : `Earn ${d.unlockAtXp} XP together`,
      };
    });

  const findAdventure = (id: string) => {
    const a = adventures.find((x) => x.id === id);
    if (!a) throw new NotFoundError("Adventure", id);
    return a;
  };

  const findMemory = (id: string) => {
    const m = memories.find((x) => x.id === id);
    if (!m) throw new NotFoundError("Memory", id);
    return m;
  };

  const replaceAdventure = (next: StoredAdventure) => {
    adventures = adventures.map((a) => (a.id === next.id ? next : a));
  };

  const references = (keepAdventureId: string | null = null) => ({
    albumIds: new Set(albums.map((a) => a.id)),
    completedAdventureIds: new Set(
      adventures
        .filter((a) => a.status === "completed" || a.id === keepAdventureId)
        .map((a) => a.id),
    ),
  });

  const byNewest = (a: Memory, b: Memory) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : a.createdAt < b.createdAt ? 1 : -1;

  const repo: DemoRepository = {
    mode: opts.mode,

    get saveFailed() {
      return saveFailed;
    },

    async getWorld() {
      const xp = totalXp();
      const decorations = decorationsAt(xp);
      return {
        ...opts.world,
        progress: {
          ...progressFromXp(xp),
          decorationsUnlocked: decorations.filter((d) => d.unlocked).length,
          decorationsTotal: decorations.length,
        },
        decorations,
        hotspots: clone(opts.hotspots),
      };
    },

    async getSectionSummaries() {
      const open = adventures.filter((a) => a.status !== "completed").length;
      const adventuresBlurb =
        open === 0
          ? "Nothing planned yet — add something to look forward to"
          : `${open} ${open === 1 ? "thing" : "things"} to look forward to`;
      const kept = memories.length;
      const memoriesBlurb =
        kept === 0
          ? "No memories yet — keep the first one"
          : `${kept} little ${kept === 1 ? "moment" : "moments"} kept`;
      return [
        { key: "adventures" as const, count: open, blurb: adventuresBlurb },
        { key: "memories" as const, count: kept, blurb: memoriesBlurb },
        ...clone(opts.otherSummaries),
      ];
    },

    async getRecentActivity(limit = 5) {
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
      return clone(
        [...done, ...kept, ...opts.otherActivity]
          .sort((a, b) => (a.at < b.at ? 1 : -1))
          .slice(0, limit),
      );
    },

    /* ----------------------------- adventures ----------------------------- */

    async listAdventures() {
      return clone(adventures.map(withXp));
    },

    async createAdventure(input) {
      const value = validateAdventureInput({ ...emptyAdventureInput(), ...input });
      if (value.status === "completed") {
        throw new ValidationError({ status: "Add it first, then mark it done to earn XP" });
      }
      const created: StoredAdventure = {
        ...value,
        id: newId("adv"),
        createdAt: new Date().toISOString(),
        completedDate: null,
      };
      adventures = [created, ...adventures];
      commit();
      return withXp(clone(created));
    },

    async updateAdventure(id, patch) {
      const current = findAdventure(id);
      const value = validateAdventureInput({ ...adventureToInput(current), ...patch });
      if (value.status === "completed" && current.status !== "completed") {
        throw new ValidationError({ status: "Use “Mark done” to complete an adventure" });
      }
      // Moving away from "completed" clears the completion date; staying completed keeps it.
      const completedDate = value.status === "completed" ? current.completedDate : null;
      const next: StoredAdventure = { ...current, ...value, completedDate };
      replaceAdventure(next);
      commit();
      return withXp(clone(next));
    },

    async deleteAdventure(id) {
      findAdventure(id);
      adventures = adventures.filter((a) => a.id !== id);
      // Memories outlive the adventure they came from; they just lose the link.
      memories = memories.map((m) => (m.adventureId === id ? { ...m, adventureId: null } : m));
      commit();
    },

    async completeAdventure(id, completedOn): Promise<CompletionResult> {
      const current = findAdventure(id);
      if (current.status === "completed") {
        return {
          adventure: withXp(clone(current)),
          xpGained: 0,
          totalXp: totalXp(),
          levelUp: null,
          unlocked: [],
        };
      }
      const before = totalXp();
      const next: StoredAdventure = { ...current, status: "completed", completedDate: completedOn };
      replaceAdventure(next);
      const after = totalXp();
      commit();
      const levelBefore = progressFromXp(before).level;
      const levelAfter = progressFromXp(after).level;
      return {
        adventure: withXp(clone(next)),
        xpGained: after - before,
        totalXp: after,
        levelUp: levelAfter > levelBefore ? levelAfter : null,
        unlocked: decorationsAt(after).filter((d) => d.unlocked && d.unlockAtXp > before),
      };
    },

    /* ------------------------------ memories ------------------------------ */

    async listMemories() {
      return clone([...memories].sort(byNewest));
    },

    async createMemory(input) {
      const value = validateMemoryInput({ ...emptyMemoryInput(), ...input }, references());
      const created: Memory = { ...value, id: newId("mem"), createdAt: new Date().toISOString() };
      memories = [created, ...memories];
      commit();
      return clone(created);
    },

    async updateMemory(id, patch) {
      const current = findMemory(id);
      const merged: MemoryInput = { ...memoryToInput(current), ...patch };
      // An existing link stays valid even if the adventure was reopened since.
      const keep = merged.adventureId === current.adventureId ? current.adventureId : null;
      const value = validateMemoryInput(merged, references(keep));
      const next: Memory = { ...current, ...value };
      memories = memories.map((m) => (m.id === id ? next : m));
      commit();
      return clone(next);
    },

    async deleteMemory(id) {
      findMemory(id);
      memories = memories.filter((m) => m.id !== id);
      commit();
    },

    async listAlbums() {
      return clone(albums);
    },

    async createAlbum(input) {
      const value = validateAlbumInput(
        input,
        albums.map((a) => a.name),
      );
      const created: Album = { ...value, id: newId("alb") };
      albums = [...albums, created];
      commit();
      return clone(created);
    },

    async deleteAlbum(id) {
      if (!albums.some((a) => a.id === id)) throw new NotFoundError("Album", id);
      albums = albums.filter((a) => a.id !== id);
      memories = memories.map((m) => (m.albumId === id ? { ...m, albumId: null } : m));
      commit();
    },

    /* ------------------------------ plumbing ------------------------------ */

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    reloadFromStorage() {
      if (!opts.storage) return;
      try {
        const raw = opts.storage.getItem(key);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        let changed = false;
        // Each part is checked on its own, so data saved by an older version
        // (adventures only) still loads and the newer parts keep their seed.
        if (isStoredAdventureList(parsed.adventures)) {
          adventures = parsed.adventures;
          changed = true;
        }
        if (isMemoryList(parsed.memories)) {
          memories = parsed.memories;
          changed = true;
        }
        if (isAlbumList(parsed.albums)) {
          albums = parsed.albums;
          changed = true;
        }
        if (changed) notify();
      } catch {
        // Corrupt or unavailable storage: keep what we have.
      }
    },

    resetToSeed() {
      adventures = clone(opts.adventures);
      memories = clone(opts.memories);
      albums = clone(opts.albums);
      saveFailed = false;
      try {
        opts.storage?.removeItem(key);
      } catch {
        // ignore
      }
      notify();
    },
  };

  return repo;
}
