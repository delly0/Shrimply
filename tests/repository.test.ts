import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRepository, NotFoundError, ValidationError } from "@/lib/data";
import { createLocalRepository } from "@/lib/data/local";
import { emptyAdventureInput } from "@/lib/data/adventures";
import { terrariumLabel } from "@/lib/data/terrariums";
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

describe("terrarium shelves", () => {
  const memory = (title: string) => ({ ...emptyMemoryInput("2026-12-06"), title });

  it("starts with one open tank, two coral shrimp, and nothing in it", async () => {
    const repo = createLocalRepository();
    const tanks = await repo.listTerrariums();
    expect(tanks).toHaveLength(1);
    expect(tanks[0]).toMatchObject({
      name: null,
      closedAt: null,
      memoryCount: 0,
      shrimp: { mine: "coral", partner: "coral" },
    });
    expect((await repo.getWorld()).terrarium.id).toBe(tanks[0].id);
  });

  it("gives the first tank a stable id and stamps its start when something first happens", async () => {
    const repo = createLocalRepository();
    const [before] = await repo.listTerrariums();
    expect(before.id).toBe("tank_first");
    expect(terrariumLabel(before)).toBe("Our first terrarium");
    await repo.createMemory(memory("Hello"));
    const [after] = await repo.listTerrariums();
    expect(after.id).toBe("tank_first");
    expect(after.startedAt).not.toBe(before.startedAt);
    expect(terrariumLabel(after)).toMatch(/^Since /);
  });

  it("closes a tank as it is and starts a fresh one, keeping the shrimp colours", async () => {
    const repo = createLocalRepository();
    const first = (await repo.listTerrariums())[0];
    const a = await repo.createMemory(memory("Before"));
    await repo.setShrimpColor(first.id, "sky");

    const closed = await repo.closeTerrarium("  Winter  ");
    expect(closed).toMatchObject({ id: first.id, name: "Winter", memoryCount: 1 });
    expect(closed.closedAt).not.toBeNull();

    const [open, shelved] = await repo.listTerrariums();
    expect(open.id).not.toBe(first.id);
    expect(open).toMatchObject({ closedAt: null, memoryCount: 0, shrimp: { mine: "sky" } });
    expect(shelved.id).toBe(first.id);

    const b = await repo.createMemory(memory("After"));
    expect(
      (await repo.getWorld()).decorations.filter((d) => d.memoryId).map((d) => d.memoryId),
    ).toEqual([b.id]);
    const old = await repo.getWorld(first.id);
    expect(old.decorations.filter((d) => d.memoryId).map((d) => d.memoryId)).toEqual([a.id]);
    expect(old.progress.memories).toBe(1);
    // the scrapbook still has everything
    expect(await repo.listMemories()).toHaveLength(2);
  });

  it("lets a quiet stretch stay open, and closing an empty tank is fine", async () => {
    const repo = createLocalRepository();
    const closed = await repo.closeTerrarium();
    expect(closed).toMatchObject({ name: null, memoryCount: 0 });
    expect(await repo.listTerrariums()).toHaveLength(2);
  });

  it("only changes your own shrimp, and only while the tank is open", async () => {
    const repo = createLocalRepository();
    const first = (await repo.listTerrariums())[0];
    const changed = await repo.setShrimpColor(first.id, "lilac");
    expect(changed.shrimp).toEqual({ mine: "lilac", partner: "coral" });
    await expect(repo.setShrimpColor(first.id, "plaid" as never)).rejects.toBeInstanceOf(
      ValidationError,
    );
    await repo.closeTerrarium();
    await expect(repo.setShrimpColor(first.id, "rose")).rejects.toBeInstanceOf(ValidationError);
    await expect(repo.setShrimpColor("nope", "rose")).rejects.toBeInstanceOf(NotFoundError);
    await expect(repo.getWorld("nope")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("checks the name length", async () => {
    await expect(createLocalRepository().closeTerrarium("x".repeat(41))).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("keeps a placement with its memory when the tank moves to the shelf", async () => {
    const repo = createLocalRepository();
    const m = await repo.createMemory(memory("Placed"));
    await repo.moveKeepsake(m.id, { x: 20, y: 80 });
    const closed = await repo.closeTerrarium();
    expect((await repo.getWorld(closed.id)).decorations.find((d) => d.memoryId)).toMatchObject({
      x: 20,
      y: 80,
    });
  });

  it("survives a reload and clears with everything else", async () => {
    const storage = fakeStorage();
    const repo = createLocalRepository(storage);
    await repo.createMemory(memory("One"));
    const closed = await repo.closeTerrarium("Kept");
    const again = createLocalRepository(storage);
    again.reloadFromStorage();
    const tanks = await again.listTerrariums();
    expect(tanks.map((t) => t.name)).toEqual([null, "Kept"]);
    expect((await again.getWorld(closed.id)).progress.memories).toBe(1);
    again.clearAll();
    expect(await again.listTerrariums()).toHaveLength(1);
  });

  it("puts memories saved before tanks existed into the open one", async () => {
    const storage = fakeStorage();
    const old = createLocalRepository(storage);
    await old.createMemory(memory("Old"));
    const saved = JSON.parse(storage.getItem("shrimply:local:v1")!);
    delete saved.terrariums;
    saved.memories = saved.memories.map((m: object) => ({ ...m, terrariumId: undefined }));
    storage.setItem("shrimply:local:v1", JSON.stringify(saved));
    const repo = createLocalRepository(storage);
    repo.reloadFromStorage();
    const [open] = await repo.listTerrariums();
    expect(open.memoryCount).toBe(1);
  });
});

describe("hand-drawn keepsakes", () => {
  const drawing = (kind: "item" | "animal" | "plant" = "animal") => ({
    kind,
    strokes: [
      {
        color: "#344c3c",
        width: 4,
        points: [
          [10, 90],
          [60, 30],
        ] as [number, number][],
      },
    ],
  });
  const memory = (over = {}) => ({
    ...emptyMemoryInput("2026-12-06"),
    title: "Our drawing",
    ...over,
  });
  const keepsake = async (repo: ReturnType<typeof createLocalRepository>, id: string) =>
    (await repo.getWorld()).decorations.find((d) => d.memoryId === id);

  it("replaces the preset keepsake with the drawing, and goes back when removed", async () => {
    const repo = createLocalRepository();
    const m = await repo.createMemory(memory({ keepsake: "lantern", sketch: drawing() }));
    expect((await keepsake(repo, m.id))?.sketch?.kind).toBe("animal");
    expect(m.sketch?.strokes).toHaveLength(1);

    await repo.updateMemory(m.id, { sketch: null });
    const back = await keepsake(repo, m.id);
    expect(back?.sketch).toBeUndefined();
    expect(back?.kind).toBe("lantern");
  });

  it("can be redrawn, and keeps its place in the tank", async () => {
    const repo = createLocalRepository();
    const m = await repo.createMemory(memory({ sketch: drawing("item") }));
    await repo.moveKeepsake(m.id, { x: 30, y: 70 });
    await repo.updateMemory(m.id, { sketch: drawing("plant") });
    expect(await keepsake(repo, m.id)).toMatchObject({ x: 30, y: 70, sketch: { kind: "plant" } });
  });

  it("is optional, and survives a reload", async () => {
    const storage = fakeStorage();
    const repo = createLocalRepository(storage);
    const plain = await repo.createMemory(memory());
    expect(plain.sketch ?? null).toBeNull();
    const drawn = await repo.createMemory(memory({ title: "Drawn", sketch: drawing() }));
    const again = createLocalRepository(storage);
    again.reloadFromStorage();
    expect((await again.listMemories()).find((x) => x.id === drawn.id)?.sketch?.kind).toBe(
      "animal",
    );
  });

  it("rejects a bad drawing with a message", async () => {
    const repo = createLocalRepository();
    await expect(
      repo.createMemory(memory({ sketch: { kind: "item", strokes: [] } })),
    ).rejects.toMatchObject({
      errors: { sketch: expect.any(String) },
    });
  });
});

describe("idea lists in the repository", () => {
  it("keeps each idea in its list, and lists can be told apart", async () => {
    const repo = createLocalRepository();
    const date = await repo.createAdventure({
      ...emptyAdventureInput(),
      title: "Picnic",
      category: "outdoors",
    });
    const film = await repo.createAdventure({
      ...emptyAdventureInput("watch"),
      title: "Cosy film",
      category: "film",
    });
    const place = await repo.createAdventure({
      ...emptyAdventureInput("place"),
      title: "Little cafe",
      category: "food",
    });
    const all = await repo.listAdventures();
    expect(all.find((a) => a.id === date.id)?.list).toBe("date");
    expect(all.find((a) => a.id === film.id)?.list).toBe("watch");
    expect(all.find((a) => a.id === place.id)?.list).toBe("place");
  });

  it("refuses a category from the wrong list", async () => {
    const repo = createLocalRepository();
    await expect(
      repo.createAdventure({
        ...emptyAdventureInput("watch"),
        title: "Wrong",
        category: "outdoors",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("can move an idea to another list when the category fits", async () => {
    const repo = createLocalRepository();
    const a = await repo.createAdventure({
      ...emptyAdventureInput(),
      title: "Dinner out",
      category: "food",
    });
    const moved = await repo.updateAdventure(a.id, { list: "place" });
    expect(moved.list).toBe("place");
    await expect(repo.updateAdventure(a.id, { list: "watch" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("completing a watched film works like anything else", async () => {
    const repo = createLocalRepository();
    const a = await repo.createAdventure({
      ...emptyAdventureInput("watch"),
      title: "Series night",
      category: "series",
    });
    const done = await repo.completeAdventure(a.id, "2026-12-09");
    expect(done).toMatchObject({ status: "completed", list: "watch" });
  });

  it("treats ideas saved before lists existed as date ideas", async () => {
    const storage = fakeStorage();
    const old = createLocalRepository(storage);
    await old.createAdventure({ ...emptyAdventureInput(), title: "Old one", category: "home" });
    const saved = JSON.parse(storage.getItem("shrimply:local:v1")!);
    saved.adventures = saved.adventures.map((a: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(a).filter(([key]) => key !== "list")),
    );
    storage.setItem("shrimply:local:v1", JSON.stringify(saved));
    const repo = createLocalRepository(storage);
    repo.reloadFromStorage();
    expect((await repo.listAdventures())[0].list).toBe("date");
    // and it can still be edited
    await repo.updateAdventure((await repo.listAdventures())[0].id, { title: "Renamed" });
  });
});
