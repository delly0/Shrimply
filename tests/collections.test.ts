import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "@/lib/data";
import { createLocalRepository } from "@/lib/data/local";
import {
  ITEM_NOTE_MAX,
  collectionsSummary,
  validateCollectionInput,
  validateItemInput,
} from "@/lib/data/collections";
import { emptyMemoryInput } from "@/lib/data/memories";
import { createSupabaseRepository } from "@/lib/data/supabase";
import { createFakeSupabase } from "./fake-supabase";

const WORLD = "11111111-1111-1111-1111-111111111111";

describe("collection rules", () => {
  it("needs a name, rejects duplicates ignoring case, and limits lengths", () => {
    expect(validateCollectionInput({ name: "  Cafes ", description: " x " })).toEqual({
      name: "Cafes",
      description: "x",
    });
    expect(() => validateCollectionInput({ name: " ", description: "" })).toThrow(ValidationError);
    expect(() => validateCollectionInput({ name: "cafes", description: "" }, ["Cafes"])).toThrow(
      /already have/,
    );
    expect(() => validateCollectionInput({ name: "x".repeat(41), description: "" })).toThrow();
    expect(() => validateCollectionInput({ name: "ok", description: "x".repeat(141) })).toThrow();
  });

  it("needs an item title and keeps notes short", () => {
    expect(validateItemInput({ title: " Rain ", note: "" })).toEqual({
      title: "Rain",
      note: "",
      memoryId: null,
    });
    expect(() => validateItemInput({ title: "", note: "" })).toThrow(ValidationError);
    expect(() => validateItemInput({ title: "a", note: "x".repeat(ITEM_NOTE_MAX + 1) })).toThrow();
  });

  it("summarises quietly", () => {
    expect(collectionsSummary(0, 0).blurb).toMatch(/Nothing collected yet/);
    expect(collectionsSummary(1, 1).blurb).toBe("1 collection, 1 thing gathered");
    expect(collectionsSummary(2, 5).blurb).toBe("2 collections, 5 things gathered");
  });
});

describe("collections on this device", () => {
  it("creates, adds items in order, summarises, and removes", async () => {
    const repo = createLocalRepository();
    expect(await repo.listCollections()).toEqual([]);
    const c = await repo.createCollection({ name: "Songs", description: "" });
    await expect(repo.createCollection({ name: "songs", description: "" })).rejects.toThrow(
      ValidationError,
    );
    const a = await repo.addCollectionItem(c.id, { title: "First", note: "" });
    await repo.addCollectionItem(c.id, { title: "Second", note: "n" });
    expect((await repo.listCollections())[0].items.map((i) => i.title)).toEqual([
      "First",
      "Second",
    ]);
    expect((await repo.getSectionSummaries()).find((s) => s.key === "collections")?.count).toBe(1);

    await repo.deleteCollectionItem(c.id, a.id);
    expect((await repo.listCollections())[0].items).toHaveLength(1);
    await expect(repo.deleteCollectionItem(c.id, a.id)).rejects.toThrow(NotFoundError);
    await expect(repo.addCollectionItem("nope", { title: "x", note: "" })).rejects.toThrow(
      NotFoundError,
    );
    await repo.deleteCollection(c.id);
    expect(await repo.listCollections()).toEqual([]);
  });

  it("survives a reload", async () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
    const one = createLocalRepository(storage);
    const c = await one.createCollection({ name: "Cafes", description: "" });
    await one.addCollectionItem(c.id, { title: "Corner", note: "" });
    const two = createLocalRepository(storage);
    two.reloadFromStorage();
    expect((await two.listCollections())[0].items[0].title).toBe("Corner");
  });
});

describe("collections in a shared world", () => {
  let fake: ReturnType<typeof createFakeSupabase>;
  let alice: ReturnType<typeof createSupabaseRepository>;
  let ben: ReturnType<typeof createSupabaseRepository>;
  beforeEach(async () => {
    fake = createFakeSupabase();
    alice = createSupabaseRepository(fake.client, WORLD, "alice");
    ben = createSupabaseRepository(fake.client, WORLD, "ben");
    await fake.client
      .from("world_members")
      .insert({ world_id: WORLD, user_id: "alice", display_name: "Del" });
    await fake.client
      .from("world_members")
      .insert({ world_id: WORLD, user_id: "ben", display_name: null });
  });

  it("lets both add to a collection, showing who added what", async () => {
    const c = await alice.createCollection({ name: "Cafes", description: "Good ones" });
    await alice.addCollectionItem(c.id, { title: "Corner", note: "" });
    await ben.addCollectionItem(c.id, { title: "Harbour", note: "great toast" });
    const [seen] = await ben.listCollections();
    expect(seen).toMatchObject({ name: "Cafes", description: "Good ones" });
    expect(seen.items.map((i) => [i.title, i.addedBy])).toEqual([
      ["Corner", "Del"],
      ["Harbour", "You"],
    ]);
    expect((await alice.getSectionSummaries()).find((s) => s.key === "collections")).toMatchObject({
      count: 1,
      blurb: "1 collection, 2 things gathered",
    });
  });

  it("validates, refuses duplicates, and removes items with their collection", async () => {
    const c = await alice.createCollection({ name: "Songs", description: "" });
    await expect(ben.createCollection({ name: "SONGS", description: "" })).rejects.toThrow(
      ValidationError,
    );
    await expect(alice.addCollectionItem(c.id, { title: "", note: "" })).rejects.toThrow(
      ValidationError,
    );
    await expect(alice.addCollectionItem("nope", { title: "x", note: "" })).rejects.toThrow(
      NotFoundError,
    );
    const item = await alice.addCollectionItem(c.id, { title: "One", note: "" });
    await alice.deleteCollectionItem(c.id, item.id);
    expect((await alice.listCollections())[0].items).toEqual([]);
    await alice.addCollectionItem(c.id, { title: "Two", note: "" });
    await alice.deleteCollection(c.id);
    expect(await ben.listCollections()).toEqual([]);
  });
});

describe("linking a memory to a collection item", () => {
  it("shows in a shared world, and unlinks when the memory is deleted", async () => {
    const fake = createFakeSupabase();
    const alice = createSupabaseRepository(fake.client, WORLD, "alice");
    const mem = await alice.createMemory({ ...emptyMemoryInput("2026-12-06"), title: "Corner" });
    const col = await alice.createCollection({ name: "Cafes", description: "" });
    const item = await alice.addCollectionItem(col.id, {
      title: "Corner",
      note: "",
      memoryId: mem.id,
    });
    expect(item.memoryId).toBe(mem.id);
    expect((await alice.listCollections())[0].items[0].memoryId).toBe(mem.id);
    await expect(
      alice.addCollectionItem(col.id, { title: "Ghost", note: "", memoryId: "nope" }),
    ).rejects.toThrow(ValidationError);
    await alice.deleteMemory(mem.id);
    expect((await alice.listCollections())[0].items[0].memoryId).toBeNull();
  });

  it("validates that the memory exists", () => {
    expect(validateItemInput({ title: "x", note: "", memoryId: "m1" }, ["m1"]).memoryId).toBe("m1");
    expect(validateItemInput({ title: "x", note: "" }, ["m1"]).memoryId).toBeNull();
    expect(() => validateItemInput({ title: "x", note: "", memoryId: "gone" }, ["m1"])).toThrow(
      /isn't here/,
    );
  });

  it("keeps the link on this device and clears it when the memory is deleted", async () => {
    const repo = createLocalRepository();
    const mem = await repo.createMemory({ ...emptyMemoryInput("2026-12-06"), title: "Corner" });
    const col = await repo.createCollection({ name: "Cafes", description: "" });
    const item = await repo.addCollectionItem(col.id, {
      title: "Corner",
      note: "",
      memoryId: mem.id,
    });
    expect(item.memoryId).toBe(mem.id);
    await expect(
      repo.addCollectionItem(col.id, { title: "Ghost", note: "", memoryId: "nope" }),
    ).rejects.toThrow(ValidationError);
    await repo.deleteMemory(mem.id);
    expect((await repo.listCollections())[0].items[0].memoryId).toBeNull();
  });
});
