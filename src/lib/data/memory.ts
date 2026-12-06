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
import type { DemoRepository } from "./repository";
import type {
  ActivityItem,
  CompletionResult,
  Decoration,
  Hotspot,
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
  /** Summaries and activity for sections that aren't built yet. */
  otherSummaries: SectionSummary[];
  otherActivity: ActivityItem[];
  /** When given, changes are saved here (e.g. localStorage in demo mode). */
  storage?: StorageLike;
  storageKey?: string;
}

const clone = <T>(v: T): T => structuredClone(v);

function newId(): string {
  const c = globalThis.crypto;
  return `adv_${c && "randomUUID" in c ? c.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)}`;
}

function isStoredAdventureList(v: unknown): v is StoredAdventure[] {
  return (
    Array.isArray(v) &&
    v.every(
      (a) =>
        a &&
        typeof a === "object" &&
        typeof a.id === "string" &&
        typeof a.title === "string" &&
        typeof a.status === "string" &&
        typeof a.category === "string",
    )
  );
}

/**
 * An in-memory repository holding adventures as the only mutable state.
 * Everything else (XP, level, unlocked decorations, summaries, activity) is
 * derived from it on read, so nothing can drift out of sync.
 */
export function createMemoryRepository(opts: MemoryRepositoryOptions): DemoRepository {
  const key = opts.storageKey ?? "shrimply:demo:v1";
  let adventures: StoredAdventure[] = clone(opts.adventures);
  const listeners = new Set<() => void>();

  const notify = () => listeners.forEach((l) => l());

  const persist = () => {
    if (!opts.storage) return;
    try {
      opts.storage.setItem(key, JSON.stringify({ adventures }));
    } catch {
      // Storage can be full or blocked (private windows). The app keeps working in memory.
    }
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

  const find = (id: string) => {
    const a = adventures.find((x) => x.id === id);
    if (!a) throw new NotFoundError("Adventure", id);
    return a;
  };

  const replace = (next: StoredAdventure) => {
    adventures = adventures.map((a) => (a.id === next.id ? next : a));
  };

  const repo: DemoRepository = {
    mode: opts.mode,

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
      const blurb =
        open === 0
          ? "Nothing planned yet — add something to look forward to"
          : `${open} ${open === 1 ? "thing" : "things"} to look forward to`;
      return [{ key: "adventures" as const, count: open, blurb }, ...clone(opts.otherSummaries)];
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
      return clone(
        [...done, ...opts.otherActivity].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit),
      );
    },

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
        id: newId(),
        createdAt: new Date().toISOString(),
        completedDate: null,
      };
      adventures = [created, ...adventures];
      persist();
      notify();
      return withXp(clone(created));
    },

    async updateAdventure(id, patch) {
      const current = find(id);
      const value = validateAdventureInput({ ...adventureToInput(current), ...patch });
      if (value.status === "completed" && current.status !== "completed") {
        throw new ValidationError({ status: "Use “Mark done” to complete an adventure" });
      }
      // Moving away from "completed" clears the completion date; staying completed keeps it.
      const completedDate = value.status === "completed" ? current.completedDate : null;
      const next: StoredAdventure = { ...current, ...value, completedDate };
      replace(next);
      persist();
      notify();
      return withXp(clone(next));
    },

    async deleteAdventure(id) {
      find(id);
      adventures = adventures.filter((a) => a.id !== id);
      persist();
      notify();
    },

    async completeAdventure(id, completedOn): Promise<CompletionResult> {
      const current = find(id);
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
      replace(next);
      const after = totalXp();
      persist();
      notify();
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
        const parsed = JSON.parse(raw) as { adventures?: unknown };
        if (isStoredAdventureList(parsed.adventures)) {
          adventures = parsed.adventures;
          notify();
        }
      } catch {
        // Corrupt or unavailable storage: keep what we have.
      }
    },

    resetToSeed() {
      adventures = clone(opts.adventures);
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
