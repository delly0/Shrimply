import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "@/lib/data";
import { emptyAdventureInput } from "@/lib/data/adventures";
import { emptyMemoryInput } from "@/lib/data/memories";
import { createSupabaseRepository } from "@/lib/data/supabase";
import { dataUrlToBlob, toMemory } from "@/lib/data/supabase-map";
import { createFakeSupabase } from "./fake-supabase";

const WORLD = "11111111-1111-1111-1111-111111111111";
// A real (tiny) PNG, base64.
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

let fake: ReturnType<typeof createFakeSupabase>;
let repo: ReturnType<typeof createSupabaseRepository>;
beforeEach(() => {
  fake = createFakeSupabase();
  repo = createSupabaseRepository(fake.client, WORLD, "u1");
});

const adventure = (over = {}) => ({ ...emptyAdventureInput(), title: "Picnic", ...over });
const memory = (over = {}) => ({
  ...emptyMemoryInput("2026-12-06"),
  title: "By the river",
  ...over,
});

describe("a new shared world", () => {
  it("is empty, in live mode", async () => {
    expect(repo.mode).toBe("live");
    expect(await repo.listAdventures()).toEqual([]);
    expect(await repo.listMemories()).toEqual([]);
    expect((await repo.getWorld()).progress).toEqual({
      memories: 0,
      withPhotos: 0,
      withoutPhotos: 0,
    });
  });
});

describe("adventures", () => {
  it("creates, trims, and marks things done", async () => {
    const a = await repo.createAdventure(adventure({ title: "  Picnic  " }));
    expect(a).toMatchObject({ title: "Picnic", status: "wishlist", completedDate: null });
    expect(fake.tables.adventures[0].world_id).toBe(WORLD);

    const done = await repo.completeAdventure(a.id, "2026-12-06");
    expect(done).toMatchObject({ status: "completed", completedDate: "2026-12-06" });
    expect((await repo.completeAdventure(a.id, "2026-12-09")).completedDate).toBe("2026-12-06");
  });

  it("validates before writing anything", async () => {
    await expect(repo.createAdventure(adventure({ title: " " }))).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(repo.createAdventure(adventure({ status: "completed" }))).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(fake.tables.adventures).toHaveLength(0);
  });

  it("only completes through completeAdventure, and reopening clears the date", async () => {
    const a = await repo.createAdventure(adventure());
    await expect(repo.updateAdventure(a.id, { status: "completed" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await repo.completeAdventure(a.id, "2026-12-06");
    expect((await repo.updateAdventure(a.id, { status: "planned" })).completedDate).toBeNull();
  });

  it("reports unknown ids", async () => {
    await expect(repo.updateAdventure("nope", { title: "x" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(repo.deleteAdventure("nope")).rejects.toBeInstanceOf(NotFoundError);
    await expect(repo.completeAdventure("nope", "2026-12-06")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("deleting one keeps the memories made from it", async () => {
    const a = await repo.createAdventure(adventure());
    await repo.completeAdventure(a.id, "2026-12-06");
    const m = await repo.createMemory(memory({ adventureId: a.id }));
    await repo.deleteAdventure(a.id);
    expect((await repo.listMemories()).find((x) => x.id === m.id)?.adventureId).toBeNull();
  });
});

describe("memories", () => {
  it("only links to completed adventures", async () => {
    const a = await repo.createAdventure(adventure());
    await expect(repo.createMemory(memory({ adventureId: a.id }))).rejects.toBeInstanceOf(
      ValidationError,
    );
    await repo.completeAdventure(a.id, "2026-12-06");
    await expect(repo.createMemory(memory({ adventureId: a.id }))).resolves.toBeTruthy();
  });

  it("lists newest first", async () => {
    await repo.createMemory(memory({ title: "Older", date: "2026-11-01" }));
    await repo.createMemory(memory({ title: "Newer", date: "2026-12-01" }));
    expect((await repo.listMemories()).map((m) => m.title)).toEqual(["Newer", "Older"]);
  });

  it("uploads photos into the world's folder and shows them via signed links", async () => {
    const m = await repo.createMemory(memory({ photos: [PNG] }));
    const [path] = fake.tables.memories[0].photo_paths as string[];
    expect(path).toMatch(new RegExp(`^${WORLD}/${m.id}/.+\\.png$`));
    expect(fake.files.has(path)).toBe(true);
    expect(m.photos).toEqual([`https://signed.test/${path}?t=1`]);
    expect(fake.tables.memories[0].photo_paths).not.toContain(PNG);
  });

  it("cleans up uploads if saving the memory fails", async () => {
    await expect(
      repo.createMemory(memory({ photos: [PNG], albumId: "missing" })),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fake.files.size).toBe(0);
    fake.failUploads.on = true;
    await expect(repo.createMemory(memory({ photos: [PNG] }))).rejects.toThrow(/storage is down/);
    expect(fake.tables.memories).toHaveLength(0);
  });

  it("keeps existing photos on edit, uploads new ones, and removes dropped ones", async () => {
    const m = await repo.createMemory(memory({ photos: [PNG] }));
    const [first] = fake.tables.memories[0].photo_paths as string[];

    const edited = await repo.updateMemory(m.id, { title: "Renamed", photos: [...m.photos, PNG] });
    expect(edited.photos).toHaveLength(2);
    expect(fake.files.size).toBe(2);
    expect((fake.tables.memories[0].photo_paths as string[])[0]).toBe(first);

    const trimmed = await repo.updateMemory(m.id, { photos: [] });
    expect(trimmed.photos).toEqual([]);
    expect(fake.files.size).toBe(0);
  });

  it("an existing adventure link survives edits", async () => {
    const a = await repo.createAdventure(adventure());
    await repo.completeAdventure(a.id, "2026-12-06");
    const m = await repo.createMemory(memory({ adventureId: a.id }));
    await repo.updateAdventure(a.id, { status: "planned" });
    await expect(repo.updateMemory(m.id, { caption: "still linked" })).resolves.toMatchObject({
      adventureId: a.id,
    });
  });

  it("deleting removes its photos too", async () => {
    const m = await repo.createMemory(memory({ photos: [PNG] }));
    await repo.deleteMemory(m.id);
    expect(fake.tables.memories).toHaveLength(0);
    expect(fake.files.size).toBe(0);
    await expect(repo.deleteMemory(m.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("feeds the home screen: keepsakes, bigger with photos, and activity", async () => {
    await repo.createMemory(memory({ title: "With photo", photos: [PNG], keepsake: "lantern" }));
    await repo.createMemory(memory({ title: "No photo" }));
    const world = await repo.getWorld();
    expect(world.progress).toEqual({ memories: 2, withPhotos: 1, withoutPhotos: 1 });
    expect(world.decorations.find((d) => d.name === "With photo")).toMatchObject({
      kind: "lantern",
      size: "large",
    });
    const summaries = await repo.getSectionSummaries();
    expect(summaries.find((s) => s.key === "memories")?.count).toBe(2);
    expect((await repo.getRecentActivity(5))[0].text).toContain("kept as a memory");
  });
});

describe("arranging the terrarium", () => {
  it("saves a spot, tells listeners, and can clear it", async () => {
    const m = await repo.createMemory(memory());
    const heard = vi.fn();
    repo.subscribe(heard);
    const moved = await repo.moveKeepsake(m.id, { x: 40, y: 80 });
    expect(moved.placement).toEqual({ x: 40, y: 80 });
    expect(fake.tables.memories[0]).toMatchObject({ terrarium_x: 40, terrarium_y: 80 });
    expect(heard).toHaveBeenCalled();
    expect((await repo.getWorld()).decorations.find((d) => d.memoryId === m.id)).toMatchObject({
      x: 40,
      y: 80,
    });
    expect((await repo.moveKeepsake(m.id, null)).placement).toBeNull();
    expect(fake.tables.memories[0]).toMatchObject({ terrarium_x: null, terrarium_y: null });
  });

  it("rejects bad spots and unknown memories", async () => {
    const m = await repo.createMemory(memory());
    await expect(repo.moveKeepsake(m.id, { x: -1, y: 5 })).rejects.toBeInstanceOf(ValidationError);
    await expect(
      repo.moveKeepsake("00000000-0000-0000-0000-000000000000", { x: 5, y: 5 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("idea lists", () => {
  it("saves the list and brings it back", async () => {
    await repo.createAdventure(adventure({ title: "Film night", list: "watch", category: "film" }));
    expect(fake.tables.adventures[0].list).toBe("watch");
    expect((await repo.listAdventures())[0]).toMatchObject({ list: "watch", category: "film" });
  });

  it("treats a row from before lists existed as a date idea", async () => {
    fake.tables.adventures.push({
      id: "old",
      world_id: WORLD,
      title: "Old",
      description: "",
      category: "home",
      status: "wishlist",
      location: "",
      link: "",
      proposed_date: null,
      notes: "",
      completed_date: null,
      created_at: "2026-11-01T00:00:00.000Z",
    });
    expect((await repo.listAdventures())[0].list).toBe("date");
  });

  it("rejects a category from the wrong list before saving", async () => {
    await expect(
      repo.createAdventure(adventure({ list: "watch", category: "outdoors" })),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fake.tables.adventures).toHaveLength(0);
  });
});

describe("hand-drawn keepsakes", () => {
  const sketch = {
    kind: "plant" as const,
    strokes: [
      {
        color: "#7c9779",
        width: 4,
        points: [
          [10, 90],
          [40, 20],
        ] as [number, number][],
      },
    ],
  };

  it("saves the drawing on the memory and draws it in the terrarium", async () => {
    const m = await repo.createMemory(memory({ sketch }));
    expect(fake.tables.memories[0].sketch).toEqual(sketch);
    expect((await repo.listMemories())[0].sketch).toEqual(sketch);
    expect((await repo.getWorld()).decorations.find((d) => d.memoryId === m.id)?.sketch).toEqual(
      sketch,
    );
  });

  it("can be removed again", async () => {
    const m = await repo.createMemory(memory({ sketch }));
    await repo.updateMemory(m.id, { sketch: null });
    expect(fake.tables.memories[0].sketch).toBeNull();
    expect(
      (await repo.getWorld()).decorations.find((d) => d.memoryId === m.id)?.sketch,
    ).toBeUndefined();
  });

  it("rejects a bad drawing before saving", async () => {
    await expect(
      repo.createMemory(memory({ sketch: { kind: "plant", strokes: [] } })),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(fake.tables.memories).toHaveLength(0);
  });
});

describe("terrarium shelves", () => {
  it("makes the first tank on demand and puts memories in it", async () => {
    const m = await repo.createMemory(memory());
    const tanks = await repo.listTerrariums();
    expect(tanks).toHaveLength(1);
    expect(tanks[0]).toMatchObject({ closedAt: null, memoryCount: 1, shrimp: { mine: "coral" } });
    expect(
      (await repo.getWorld()).decorations.filter((d) => d.memoryId).map((d) => d.memoryId),
    ).toEqual([m.id]);
  });

  it("closes a tank, starts another, and scopes each world to its tank", async () => {
    const before = await repo.createMemory(memory({ title: "Before" }));
    const closed = await repo.closeTerrarium(" Summer ");
    expect(closed).toMatchObject({ name: "Summer", memoryCount: 1 });
    expect(closed.closedAt).not.toBeNull();
    const after = await repo.createMemory(memory({ title: "After" }));

    const [open, shelved] = await repo.listTerrariums();
    expect(open).toMatchObject({ closedAt: null, memoryCount: 1 });
    expect(shelved.id).toBe(closed.id);
    expect(
      (await repo.getWorld()).decorations.filter((d) => d.memoryId).map((d) => d.memoryId),
    ).toEqual([after.id]);
    expect(
      (await repo.getWorld(closed.id)).decorations.filter((d) => d.memoryId).map((d) => d.memoryId),
    ).toEqual([before.id]);
    await expect(repo.getWorld("00000000-0000-0000-0000-000000000000")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("keeps each person's shrimp colour apart", async () => {
    const other = createSupabaseRepository(fake.client, WORLD, "u2");
    const tank = (await repo.listTerrariums())[0];
    await repo.setShrimpColor(tank.id, "sky");
    await other.setShrimpColor(tank.id, "rose");
    expect((await repo.listTerrariums())[0].shrimp).toEqual({ mine: "sky", partner: "rose" });
    expect((await other.listTerrariums())[0].shrimp).toEqual({ mine: "rose", partner: "sky" });
  });

  it("rejects a bad colour, a closed tank and a long name", async () => {
    const tank = (await repo.listTerrariums())[0];
    await expect(repo.setShrimpColor(tank.id, "plaid" as never)).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(repo.closeTerrarium("x".repeat(41))).rejects.toBeInstanceOf(ValidationError);
    await repo.closeTerrarium();
    await expect(repo.setShrimpColor(tank.id, "rose")).rejects.toBeInstanceOf(ValidationError);
  });

  it("tells listeners about changes", async () => {
    const heard = vi.fn();
    repo.subscribe(heard);
    const tank = (await repo.listTerrariums())[0];
    await repo.setShrimpColor(tank.id, "mint");
    await repo.closeTerrarium();
    expect(heard).toHaveBeenCalledTimes(2);
  });
});

describe("members and who kept what", () => {
  const people = () =>
    fake.tables.world_members.push(
      { world_id: WORLD, user_id: "u1", display_name: "Del" },
      { world_id: WORLD, user_id: "u2", display_name: null },
    );

  it("lists people with their chosen names, you first, and kind fallbacks", async () => {
    people();
    expect(await repo.listMembers()).toEqual([
      { userId: "u1", name: "Del", isMe: true },
      { userId: "u2", name: "Your partner", isMe: false },
    ]);
    fake.tables.world_members[0].display_name = null;
    expect((await repo.listMembers())[0].name).toBe("You");
  });

  it("carries who kept each memory", async () => {
    const m = await repo.createMemory(memory());
    fake.tables.memories[0].created_by = "u2"; // the database fills this in with the signed-in user
    expect((await repo.listMemories()).find((x) => x.id === m.id)?.createdBy).toBe("u2");
  });

  it("hears about name changes too", async () => {
    const listener = vi.fn();
    repo.subscribe(listener);
    fake.emitChange();
    expect(listener).toHaveBeenCalled();
  });
});

describe("albums", () => {
  it("creates, rejects duplicates, and deleting keeps the memories", async () => {
    const album = await repo.createAlbum({ name: "Trips", description: "" });
    await expect(repo.createAlbum({ name: "trips", description: "" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    const m = await repo.createMemory(memory({ albumId: album.id }));
    await repo.deleteAlbum(album.id);
    expect(await repo.listAlbums()).toEqual([]);
    expect((await repo.listMemories()).find((x) => x.id === m.id)?.albumId).toBeNull();
    await expect(repo.deleteAlbum(album.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("live updates", () => {
  it("tells listeners about your changes and your partner's", async () => {
    const listener = vi.fn();
    const stop = repo.subscribe(listener);
    await repo.createAdventure(adventure());
    expect(listener).toHaveBeenCalledTimes(1);
    fake.emitChange();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    expect(fake.subscriberCount()).toBe(0); // channel closed when nobody is listening
  });
});

describe("row mapping", () => {
  it("maps rows to the app's shape and drops photos it has no link for", () => {
    const m = toMemory(
      {
        id: "m",
        title: "T",
        caption: "",
        body: "",
        date: "2026-12-01",
        location: "",
        tags: ["a"],
        album_id: null,
        adventure_id: null,
        photo_paths: ["a.jpg", "b.jpg"],
        art: null,
        keepsake: null,
        created_at: "2026-12-01T00:00:00Z",
      },
      new Map([["a.jpg", "https://x/a"]]),
    );
    expect(m.photos).toEqual(["https://x/a"]);
    expect(m.createdAt).toBe("2026-12-01T00:00:00Z");
  });

  it("decodes data URLs and refuses anything else", async () => {
    const blob = dataUrlToBlob(PNG);
    expect(blob.type).toBe("image/png");
    expect(blob.size).toBeGreaterThan(10);
    expect(() => dataUrlToBlob("https://example.com/a.png")).toThrow();
  });
});
