import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRepository, NotFoundError, ValidationError } from "@/lib/data";
import { emptyAdventureInput } from "@/lib/data/adventures";
import type { StorageLike } from "@/lib/data/memory";
import { createSampleRepository } from "@/lib/data/sample";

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

describe("sample data and derived world", () => {
  it("getRepository returns the sample repository", () => {
    expect(getRepository().mode).toBe("sample");
  });

  it("derives progress from completed adventures", async () => {
    const world = await createSampleRepository().getWorld();
    expect(world.progress).toMatchObject({ totalXp: 190, level: 2, xp: 90, xpForNextLevel: 200 });
    const unlocked = world.decorations.filter((d) => d.unlocked).length;
    expect(world.progress.decorationsUnlocked).toBe(unlocked);
    expect(world.progress.decorationsTotal).toBe(world.decorations.length);
    expect(unlocked).toBe(6);
  });

  it("gives every locked decoration a hint", async () => {
    const world = await createSampleRepository().getWorld();
    for (const d of world.decorations.filter((x) => !x.unlocked))
      expect(d.unlockHint).toMatch(/XP/);
  });

  it("has a hotspot for each section and summaries that match", async () => {
    const repo = createSampleRepository();
    const [world, summaries] = await Promise.all([repo.getWorld(), repo.getSectionSummaries()]);
    expect(world.hotspots.map((h) => h.section).sort()).toEqual(summaries.map((s) => s.key).sort());
  });

  it("does not leak shared state between calls", async () => {
    const repo = createSampleRepository();
    const a = await repo.getWorld();
    a.name = "mutated";
    expect((await repo.getWorld()).name).toBe("Our World");
    const list = await repo.listAdventures();
    list[0].title = "mutated";
    expect((await repo.listAdventures())[0].title).not.toBe("mutated");
  });

  it("respects the activity limit and sorts newest first", async () => {
    const repo = createSampleRepository();
    const items = await repo.getRecentActivity(3);
    expect(items).toHaveLength(3);
    const dates = items.map((i) => i.at);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe("adventure CRUD", () => {
  it("creates, trims and lists newest first", async () => {
    const repo = createSampleRepository();
    const created = await repo.createAdventure(input({ title: "  Lantern walk  " }));
    expect(created.title).toBe("Lantern walk");
    expect(created.xp).toBe(10);
    expect(created.completedDate).toBeNull();
    expect((await repo.listAdventures())[0].id).toBe(created.id);
  });

  it("rejects invalid input without changing anything", async () => {
    const repo = createSampleRepository();
    const before = (await repo.listAdventures()).length;
    await expect(repo.createAdventure(input({ title: " " }))).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect((await repo.listAdventures()).length).toBe(before);
  });

  it("will not create something already completed (XP is earned by completing)", async () => {
    await expect(
      createSampleRepository().createAdventure(input({ status: "completed" })),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("updates fields and validates the merged result", async () => {
    const repo = createSampleRepository();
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
      createSampleRepository().updateAdventure("a9", { status: "completed" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("reopening a completed adventure clears its date and takes its XP back", async () => {
    const repo = createSampleRepository();
    const reopened = await repo.updateAdventure("a1", { status: "planned" });
    expect(reopened.completedDate).toBeNull();
    expect((await repo.getWorld()).progress.totalXp).toBe(150);
  });

  it("deletes, and reports unknown ids", async () => {
    const repo = createSampleRepository();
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
  it("awards XP, unlocks decorations and raises the level", async () => {
    const repo = createSampleRepository();

    const first = await repo.completeAdventure("a10", "2026-12-06"); // bold quest, +60 -> 250
    expect(first).toMatchObject({ xpGained: 60, totalXp: 250, levelUp: null });
    expect(first.unlocked.map((d) => d.name)).toEqual(["Pebble path"]);
    expect(first.adventure).toMatchObject({ status: "completed", completedDate: "2026-12-06" });

    const second = await repo.completeAdventure("a8", "2026-12-06"); // curious, +40 -> 290
    expect(second).toMatchObject({ xpGained: 40, levelUp: null, unlocked: [] });

    const third = await repo.completeAdventure("a11", "2026-12-06"); // cosy, +20 -> 310
    expect(third).toMatchObject({ xpGained: 20, totalXp: 310, levelUp: 3 });

    const world = await repo.getWorld();
    expect(world.progress).toMatchObject({ level: 3, xp: 10, totalXp: 310 });
  });

  it("is idempotent", async () => {
    const repo = createSampleRepository();
    await repo.completeAdventure("a9", "2026-12-06");
    const again = await repo.completeAdventure("a9", "2026-12-07");
    expect(again).toMatchObject({ xpGained: 0, levelUp: null, unlocked: [] });
    expect(again.adventure.completedDate).toBe("2026-12-06");
  });

  it("updates summaries and activity", async () => {
    const repo = createSampleRepository();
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
    const a = createSampleRepository(storage);
    await a.createAdventure(input({ title: "Saved one" }));
    await a.completeAdventure("a9", "2026-12-06");

    const b = createSampleRepository(storage);
    b.reloadFromStorage();
    const titles = (await b.listAdventures()).map((x) => x.title);
    expect(titles).toContain("Saved one");
    expect((await b.getWorld()).progress.totalXp).toBe(200);
  });

  it("keeps the seed if saved data is corrupt or the wrong shape", async () => {
    storage.setItem("shrimply:demo:v1", "{not json");
    const a = createSampleRepository(storage);
    a.reloadFromStorage();
    expect((await a.listAdventures()).length).toBe(11);

    storage.setItem("shrimply:demo:v1", JSON.stringify({ adventures: [{ nope: true }] }));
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
    const repo = createSampleRepository(broken);
    repo.reloadFromStorage();
    await expect(repo.createAdventure(input())).resolves.toBeTruthy();
    expect(() => repo.resetToSeed()).not.toThrow();
  });

  it("notifies subscribers on change and stops after unsubscribe", async () => {
    const repo = createSampleRepository(storage);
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
    const repo = createSampleRepository(storage);
    await repo.deleteAdventure("a9");
    const listener = vi.fn();
    repo.subscribe(listener);
    repo.resetToSeed();
    expect(listener).toHaveBeenCalled();
    expect(storage.data.size).toBe(0);
    expect((await repo.listAdventures()).length).toBe(11);
  });
});
