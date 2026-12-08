import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRepository, NotFoundError, ValidationError } from "@/lib/data";
import { createLocalRepository } from "@/lib/data/local";
import { emptyAdventureInput } from "@/lib/data/adventures";
import { emptyMemoryInput } from "@/lib/data/memories";
import type { StorageLike } from "@/lib/data/memory";
import { createFixtureRepository } from "./fixtures";

function fakeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

const input = (over: Partial<ReturnType<typeof emptyAdventureInput>> = {}) => ({
  ...emptyAdventureInput(),
  title: "Lantern walk",
  ...over,
});

describe("a new, empty world", () => {
  it("getRepository returns the local repository, with nothing made up in it", async () => {
    const repo = getRepository();
    expect(repo.mode).toBe("local");
    expect(await repo.listAdventures()).toEqual([]);
    expect(await repo.listMemories()).toEqual([]);
    expect(await repo.listAlbums()).toEqual([]);
    expect(await repo.getRecentActivity()).toEqual([]);
  });

  it("starts with only the scenery, and zero progress", async () => {
    const world = await getRepository().getWorld();
    expect(world.progress).toEqual({ memories: 0, withPhotos: 0, withoutPhotos: 0 });
    expect(world.decorations.every((d) => d.memoryId === null)).toBe(true);
    expect(world.hotspots).toHaveLength(4);
  });

  it("says so plainly when there is nothing yet", async () => {
    const summaries = await getRepository().getSectionSummaries();
    expect(summaries.find((s) => s.key === "memories")?.blurb).toMatch(/No memories yet/);
    expect(summaries.find((s) => s.key === "adventures")?.count).toBe(0);
  });

  it("clearing returns to empty, even from fixture-like saved data", async () => {
    const storage = fakeStorage();
    const repo = createLocalRepository(storage);
    await repo.createAdventure(input({ title: "Mine" }));
    repo.clearAll();
    expect(await repo.listAdventures()).toEqual([]);
    expect(storage.data.size).toBe(0);
  });
});

describe("fixture data and derived world", () => {
  it("grows the world from memories, one keepsake each", async () => {
    const world = await createFixtureRepository().getWorld();
    expect(world.progress).toEqual({ memories: 8, withPhotos: 0, withoutPhotos: 8 });
    const kept = world.decorations.filter((d) => d.memoryId);
    expect(kept).toHaveLength(8);
    expect(world.decorations).toHaveLength(8 + 2); // plus the starting decorations
    expect(kept.every((d) => d.size === "small")).toBe(true);
  });

  it("has a hotspot for each section and summaries that match", async () => {
    const repo = createFixtureRepository();
    const [world, summaries] = await Promise.all([repo.getWorld(), repo.getSectionSummaries()]);
    expect(world.hotspots.map((h) => h.section).sort()).toEqual(summaries.map((s) => s.key).sort());
  });

  it("does not leak shared state between calls", async () => {
    const repo = createFixtureRepository();
    const a = await repo.getWorld();
    a.name = "mutated";
    expect((await repo.getWorld()).name).toBe("Our World");
    const list = await repo.listAdventures();
    list[0].title = "mutated";
    expect((await repo.listAdventures())[0].title).not.toBe("mutated");
  });

  it("respects the activity limit and sorts newest first", async () => {
    const repo = createFixtureRepository();
    const items = await repo.getRecentActivity(3);
    expect(items).toHaveLength(3);
    const dates = items.map((i) => i.at);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe("adventure CRUD", () => {
  it("creates, trims and lists newest first", async () => {
    const repo = createFixtureRepository();
    const created = await repo.createAdventure(input({ title: "  Lantern walk  " }));
    expect(created.title).toBe("Lantern walk");
    expect(created.completedDate).toBeNull();
    expect((await repo.listAdventures())[0].id).toBe(created.id);
  });

  it("rejects invalid input without changing anything", async () => {
    const repo = createFixtureRepository();
    const before = (await repo.listAdventures()).length;
    await expect(repo.createAdventure(input({ title: " " }))).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect((await repo.listAdventures()).length).toBe(before);
  });

  it("will not create something already completed (XP is earned by completing)", async () => {
    await expect(
      createFixtureRepository().createAdventure(input({ status: "completed" })),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("updates fields and validates the merged result", async () => {
    const repo = createFixtureRepository();
    const updated = await repo.updateAdventure("a9", {
      title: "Stargazing",
      status: "planned",
      proposedDate: "2027-01-05",
    });
    expect(updated).toMatchObject({
      title: "Stargazing",
      status: "planned",
      proposedDate: "2027-01-05",
    });
    await expect(repo.updateAdventure("a9", { link: "ftp://nope" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("will not complete through update()", async () => {
    await expect(
      createFixtureRepository().updateAdventure("a9", { status: "completed" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("reopening a completed adventure clears its date", async () => {
    const repo = createFixtureRepository();
    const reopened = await repo.updateAdventure("a1", { status: "planned" });
    expect(reopened.completedDate).toBeNull();
  });

  it("deletes, and reports unknown ids", async () => {
    const repo = createFixtureRepository();
    await repo.deleteAdventure("a9");
    expect((await repo.listAdventures()).some((a) => a.id === "a9")).toBe(false);
    await expect(repo.deleteAdventure("a9")).rejects.toBeInstanceOf(NotFoundError);
    await expect(repo.updateAdventure("nope", { title: "x" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(repo.completeAdventure("nope", "2026-12-06")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("completing adventures", () => {
  it("marks it done with the given date", async () => {
    const repo = createFixtureRepository();
    const done = await repo.completeAdventure("a10", "2026-12-06");
    expect(done).toMatchObject({ status: "completed", completedDate: "2026-12-06" });
  });

  it("does not grow the world by itself; only kept memories do", async () => {
    const repo = createFixtureRepository();
    const before = (await repo.getWorld()).decorations.length;
    await repo.completeAdventure("a10", "2026-12-06");
    expect((await repo.getWorld()).decorations).toHaveLength(before);
  });

  it("is idempotent", async () => {
    const repo = createFixtureRepository();
    await repo.completeAdventure("a9", "2026-12-06");
    const again = await repo.completeAdventure("a9", "2026-12-07");
    expect(again.completedDate).toBe("2026-12-06");
  });

  it("updates summaries and activity", async () => {
    const repo = createFixtureRepository();
    const before = (await repo.getSectionSummaries()).find((s) => s.key === "adventures")!;
    await repo.completeAdventure("a9", "2026-12-06");
    const after = (await repo.getSectionSummaries()).find((s) => s.key === "adventures")!;
    expect(after.count).toBe(before.count - 1);
    const [latest] = await repo.getRecentActivity(1);
    expect(latest.text).toContain("Stargazing in the hills");
  });
});

describe("persistence and change notifications", () => {
  let storage: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    storage = fakeStorage();
  });

  it("saves changes and a new repository can read them back", async () => {
    const a = createFixtureRepository(storage);
    await a.createAdventure(input({ title: "Saved one" }));
    await a.completeAdventure("a9", "2026-12-06");

    const b = createFixtureRepository(storage);
    b.reloadFromStorage();
    const titles = (await b.listAdventures()).map((x) => x.title);
    expect(titles).toContain("Saved one");
    expect((await b.listAdventures()).find((x) => x.id === "a9")?.status).toBe("completed");
  });

  it("keeps the seed if saved data is corrupt or the wrong shape", async () => {
    storage.setItem("shrimply:local:v1", "{not json");
    const a = createFixtureRepository(storage);
    a.reloadFromStorage();
    expect((await a.listAdventures()).length).toBe(11);

    storage.setItem("shrimply:local:v1", JSON.stringify({ adventures: [{ nope: true }] }));
    a.reloadFromStorage();
    expect((await a.listAdventures()).length).toBe(11);
  });

  it("keeps working in memory when storage throws", async () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const repo = createFixtureRepository(broken);
    repo.reloadFromStorage();
    await expect(repo.createAdventure(input())).resolves.toBeTruthy();
    expect(() => repo.clearAll()).not.toThrow();
  });

  it("notifies subscribers on change and stops after unsubscribe", async () => {
    const repo = createFixtureRepository(storage);
    const listener = vi.fn();
    const off = repo.subscribe(listener);
    await repo.createAdventure(input());
    await repo.completeAdventure("a9", "2026-12-06");
    await repo.deleteAdventure("a10");
    expect(listener).toHaveBeenCalledTimes(3);
    off();
    await repo.createAdventure(input({ title: "Another" }));
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("resets to the seed and clears saved data", async () => {
    const repo = createFixtureRepository(storage);
    await repo.deleteAdventure("a9");
    const listener = vi.fn();
    repo.subscribe(listener);
    repo.clearAll();
    expect(listener).toHaveBeenCalled();
    expect(storage.data.size).toBe(0);
    expect((await repo.listAdventures()).length).toBe(11);
  });
});

describe("keepsakes in the terrarium", () => {
  const memory = (over = {}) => ({
    ...emptyMemoryInput("2026-12-06"),
    title: "Lantern walk",
    ...over,
  });
  const photo = "data:image/jpeg;base64,AAAA";
  const keepsakeOf = async (repo: ReturnType<typeof createFixtureRepository>, id: string) =>
    (await repo.getWorld()).decorations.find((d) => d.memoryId === id);

  it("adds a keepsake when a memory is kept, and removes it when the memory goes", async () => {
    const repo = createFixtureRepository();
    const m = await repo.createMemory(memory());
    expect(await keepsakeOf(repo, m.id)).toMatchObject({ name: "Lantern walk", size: "small" });
    await repo.deleteMemory(m.id);
    expect(await keepsakeOf(repo, m.id)).toBeUndefined();
  });

  it("grows bigger with a photo", async () => {
    const repo = createFixtureRepository();
    const m = await repo.createMemory(memory({ photos: [photo] }));
    expect((await keepsakeOf(repo, m.id))?.size).toBe("large");
    await repo.updateMemory(m.id, { photos: [] });
    expect((await keepsakeOf(repo, m.id))?.size).toBe("small");
  });

  it("uses the chosen object, else one picked from the artwork", async () => {
    const repo = createFixtureRepository();
    const picked = await repo.createMemory(memory({ keepsake: "lantern", art: "fern" }));
    expect((await keepsakeOf(repo, picked.id))?.kind).toBe("lantern");
    const auto = await repo.createMemory(memory({ art: "fern" }));
    expect((await keepsakeOf(repo, auto.id))?.kind).toBe("fern");
    await repo.updateMemory(auto.id, { keepsake: "stone" });
    expect((await keepsakeOf(repo, auto.id))?.kind).toBe("stone");
  });

  it("never moves existing keepsakes when a new one is added", async () => {
    const repo = createFixtureRepository();
    const before = (await repo.getWorld()).decorations;
    await repo.createMemory(memory());
    const after = (await repo.getWorld()).decorations;
    for (const d of before)
      expect(after.find((x) => x.id === d.id)).toMatchObject({ x: d.x, layer: d.layer });
  });

  it("rejects an unknown keepsake", async () => {
    await expect(
      createFixtureRepository().createMemory(memory({ keepsake: "spaceship" as never })),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("remembers where a keepsake was put, and can return it to automatic", async () => {
    const repo = createFixtureRepository();
    const m = await repo.createMemory(memory());
    const auto = await keepsakeOf(repo, m.id);
    expect(auto?.y).toBeUndefined();

    await repo.moveKeepsake(m.id, { x: 30, y: 90 });
    expect(await keepsakeOf(repo, m.id)).toMatchObject({ x: 30, y: 90, layer: "front" });
    await repo.moveKeepsake(m.id, { x: 61.4, y: 10 });
    expect(await keepsakeOf(repo, m.id)).toMatchObject({ x: 61, y: 10, layer: "back" });
    // editing the memory doesn't lose its spot
    await repo.updateMemory(m.id, { title: "Renamed" });
    expect(await keepsakeOf(repo, m.id)).toMatchObject({ name: "Renamed", x: 61, y: 10 });

    await repo.moveKeepsake(m.id, null);
    expect(await keepsakeOf(repo, m.id)).toMatchObject({ x: auto?.x, layer: auto?.layer });
    expect((await keepsakeOf(repo, m.id))?.y).toBeUndefined();
  });

  it("keeps a keepsake inside the tank and rejects nonsense", async () => {
    const repo = createFixtureRepository();
    const m = await repo.createMemory(memory());
    await repo.moveKeepsake(m.id, { x: 0, y: 100 });
    expect(await keepsakeOf(repo, m.id)).toMatchObject({ x: 4, y: 100 });
    await expect(repo.moveKeepsake(m.id, { x: 120, y: 5 })).rejects.toBeInstanceOf(ValidationError);
    await expect(repo.moveKeepsake(m.id, { x: NaN, y: 5 })).rejects.toBeInstanceOf(ValidationError);
    await expect(repo.moveKeepsake("nope", { x: 5, y: 5 })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("counts memories still waiting for a photo", async () => {
    const repo = createFixtureRepository();
    await repo.createMemory(memory({ photos: [photo] }));
    expect((await repo.getWorld()).progress).toEqual({
      memories: 9,
      withPhotos: 1,
      withoutPhotos: 8,
    });
  });
});
