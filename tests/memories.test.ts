import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@/lib/data";
import {
  emptyMemoryInput,
  normalizeTags,
  parseTagInput,
  validateAlbumInput,
  validateMemoryInput,
} from "@/lib/data/memories";
import type { StorageLike } from "@/lib/data/memory";
import { createFixtureRepository } from "./fixtures";

const refs = { albumIds: new Set(["al1"]), completedAdventureIds: new Set(["a1"]) };
const valid = () => ({ ...emptyMemoryInput("2026-12-01"), title: "Lantern walk" });

function errorsFor(input: ReturnType<typeof valid>, r = refs) {
  try {
    validateMemoryInput(input, r);
  } catch (e) {
    if (e instanceof ValidationError) return e.errors;
    throw e;
  }
  return {};
}

const png = "data:image/png;base64,iVBORw0KGgo=";

describe("tags", () => {
  it("normalises, de-duplicates and drops blanks", () => {
    expect(normalizeTags(["#Picnic", " river ", "PICNIC", "", "  "])).toEqual(["picnic", "river"]);
    expect(normalizeTags(["rainy day"])).toEqual(["rainy-day"]);
  });
  it("parses comma and newline separated input", () => {
    expect(parseTagInput("coffee, #Cosy\nrainy day,,")).toEqual(["coffee", "cosy", "rainy-day"]);
  });
});

describe("validateMemoryInput", () => {
  it("accepts a minimal memory and trims", () => {
    const out = validateMemoryInput(
      { ...valid(), title: "  Lantern walk ", tags: ["#A", "a"] },
      refs,
    );
    expect(out.title).toBe("Lantern walk");
    expect(out.tags).toEqual(["a"]);
  });

  it("needs a name and a real date", () => {
    expect(errorsFor({ ...valid(), title: " " }).title).toBeTruthy();
    expect(errorsFor({ ...valid(), date: "" }).date).toBeTruthy();
    expect(errorsFor({ ...valid(), date: "2026-02-30" }).date).toBeTruthy();
  });

  it("limits text, tags and photos", () => {
    expect(errorsFor({ ...valid(), caption: "x".repeat(141) }).caption).toBeTruthy();
    expect(errorsFor({ ...valid(), body: "x".repeat(4001) }).body).toBeTruthy();
    expect(
      errorsFor({ ...valid(), tags: Array.from({ length: 9 }, (_, i) => `t${i}`) }).tags,
    ).toBeTruthy();
    expect(errorsFor({ ...valid(), tags: ["x".repeat(25)] }).tags).toBeTruthy();
    expect(errorsFor({ ...valid(), photos: Array(5).fill(png) }).photos).toBeTruthy();
  });

  it("only accepts image data URLs of a sensible size", () => {
    expect(errorsFor({ ...valid(), photos: [png] }).photos).toBeUndefined();
    expect(errorsFor({ ...valid(), photos: ["https://example.com/a.jpg"] }).photos).toBeTruthy();
    expect(
      errorsFor({ ...valid(), photos: ["data:text/html;base64,PHNjcmlwdD4="] }).photos,
    ).toBeTruthy();
    expect(
      errorsFor({ ...valid(), photos: [`data:image/jpeg;base64,${"A".repeat(400_001)}`] }).photos,
    ).toBeTruthy();
  });

  it("checks album and adventure links exist", () => {
    expect(errorsFor({ ...valid(), albumId: "al1" }).albumId).toBeUndefined();
    expect(errorsFor({ ...valid(), albumId: "nope" }).albumId).toBeTruthy();
    expect(errorsFor({ ...valid(), adventureId: "a1" }).adventureId).toBeUndefined();
    expect(errorsFor({ ...valid(), adventureId: "a9" }).adventureId).toBeTruthy();
  });
});

describe("validateAlbumInput", () => {
  it("needs a unique name", () => {
    expect(() => validateAlbumInput({ name: " ", description: "" }, [])).toThrow(ValidationError);
    expect(() => validateAlbumInput({ name: "firsts", description: "" }, ["Firsts"])).toThrow(
      ValidationError,
    );
    expect(validateAlbumInput({ name: " Winter ", description: "" }, ["Firsts"]).name).toBe(
      "Winter",
    );
  });
});

const input = (over: Partial<ReturnType<typeof valid>> = {}) => ({ ...valid(), ...over });

describe("memories in the repository", () => {
  it("starts with seeded memories, newest first, and derives the summary", async () => {
    const repo = createFixtureRepository();
    const list = await repo.listMemories();
    expect(list).toHaveLength(8);
    const dates = list.map((m) => m.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    const summary = (await repo.getSectionSummaries()).find((s) => s.key === "memories")!;
    expect(summary).toMatchObject({ count: 8, blurb: "8 little moments kept" });
  });

  it("creates a memory, validates, and shows up in summary and activity", async () => {
    const repo = createFixtureRepository();
    const created = await repo.createMemory(
      input({ title: "Lantern walk", date: "2026-12-06", albumId: "al2" }),
    );
    expect(created.id).toMatch(/^mem_/);
    expect((await repo.listMemories())[0].id).toBe(created.id);
    expect((await repo.getSectionSummaries()).find((s) => s.key === "memories")!.count).toBe(9);
    expect((await repo.getRecentActivity(1))[0].text).toContain("Lantern walk");
    await expect(repo.createMemory(input({ title: "" }))).rejects.toBeInstanceOf(ValidationError);
    await expect(repo.createMemory(input({ albumId: "nope" }))).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("only links to completed adventures", async () => {
    const repo = createFixtureRepository();
    await expect(repo.createMemory(input({ adventureId: "a9" }))).rejects.toBeInstanceOf(
      ValidationError,
    ); // wishlist
    await expect(repo.createMemory(input({ adventureId: "a5" }))).resolves.toBeTruthy(); // completed
  });

  it("updates, keeps an existing link even if the adventure is reopened, and 404s", async () => {
    const repo = createFixtureRepository();
    await repo.updateAdventure("a1", { status: "planned" }); // reopen the picnic
    const updated = await repo.updateMemory("m1", { caption: "Still lovely" });
    expect(updated).toMatchObject({ caption: "Still lovely", adventureId: "a1" });
    await expect(repo.updateMemory("m1", { adventureId: "a2" })).resolves.toBeTruthy();
    await expect(repo.updateMemory("m2", { adventureId: "a1" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(repo.updateMemory("nope", { title: "x" })).rejects.toBeInstanceOf(NotFoundError);
  });

  it("deletes a memory", async () => {
    const repo = createFixtureRepository();
    await repo.deleteMemory("m8");
    expect((await repo.listMemories()).some((m) => m.id === "m8")).toBe(false);
    await expect(repo.deleteMemory("m8")).rejects.toBeInstanceOf(NotFoundError);
  });

  it("deleting an adventure keeps its memories but removes the link", async () => {
    const repo = createFixtureRepository();
    await repo.deleteAdventure("a1");
    const picnic = (await repo.listMemories()).find((m) => m.id === "m1");
    expect(picnic).toBeTruthy();
    expect(picnic!.adventureId).toBeNull();
  });
});

describe("albums", () => {
  it("lists, creates (unique names) and deletes", async () => {
    const repo = createFixtureRepository();
    expect((await repo.listAlbums()).map((a) => a.name)).toEqual([
      "Little trips",
      "Home days",
      "Firsts",
    ]);
    const created = await repo.createAlbum({ name: "Winter", description: "" });
    expect(created.id).toMatch(/^alb_/);
    await expect(repo.createAlbum({ name: "winter", description: "" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("deleting an album keeps its memories", async () => {
    const repo = createFixtureRepository();
    const before = (await repo.listMemories()).length;
    await repo.deleteAlbum("al1");
    const after = await repo.listMemories();
    expect(after).toHaveLength(before);
    expect(after.every((m) => m.albumId !== "al1")).toBe(true);
    expect(await repo.listAlbums()).toHaveLength(2);
    await expect(repo.deleteAlbum("al1")).rejects.toBeInstanceOf(NotFoundError);
  });
});

function fakeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe("persistence of memories", () => {
  let storage: ReturnType<typeof fakeStorage>;
  beforeEach(() => {
    storage = fakeStorage();
  });

  it("saves and reloads memories and albums", async () => {
    const a = createFixtureRepository(storage);
    await a.createAlbum({ name: "Winter", description: "" });
    await a.createMemory(input({ title: "Saved memory", photos: [png] }));
    const b = createFixtureRepository(storage);
    b.reloadFromStorage();
    const mems = await b.listMemories();
    expect(mems.find((m) => m.title === "Saved memory")?.photos).toEqual([png]);
    expect((await b.listAlbums()).map((x) => x.name)).toContain("Winter");
  });

  it("loads data saved by the earlier version (adventures only) and keeps seeded memories", async () => {
    const older = createFixtureRepository();
    storage.setItem(
      "shrimply:local:v1",
      JSON.stringify({ adventures: await older.listAdventures() }),
    );
    const repo = createFixtureRepository(storage);
    repo.reloadFromStorage();
    expect(await repo.listMemories()).toHaveLength(8);
  });

  it("ignores a wrongly shaped memories entry without losing the rest", async () => {
    const repo = createFixtureRepository(storage);
    storage.setItem(
      "shrimply:local:v1",
      JSON.stringify({ memories: [{ nope: true }], albums: "x" }),
    );
    repo.reloadFromStorage();
    expect(await repo.listMemories()).toHaveLength(8);
    expect(await repo.listAlbums()).toHaveLength(3);
  });

  it("flags when saving fails (storage full) but keeps working in memory", async () => {
    const full: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {},
    };
    const repo = createFixtureRepository(full);
    expect(repo.saveFailed).toBe(false);
    const created = await repo.createMemory(input({ title: "Too big", date: "2026-12-20" }));
    expect(repo.saveFailed).toBe(true);
    expect((await repo.listMemories())[0].id).toBe(created.id);
    repo.clearAll();
    expect(repo.saveFailed).toBe(false);
  });

  it("notifies subscribers for memory and album changes", async () => {
    const repo = createFixtureRepository(storage);
    const listener = vi.fn();
    repo.subscribe(listener);
    const m = await repo.createMemory(input());
    await repo.updateMemory(m.id, { caption: "x" });
    await repo.deleteMemory(m.id);
    const a = await repo.createAlbum({ name: "Temp", description: "" });
    await repo.deleteAlbum(a.id);
    expect(listener).toHaveBeenCalledTimes(5);
  });
});
