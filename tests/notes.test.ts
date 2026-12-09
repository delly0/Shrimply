import { beforeEach, describe, expect, it } from "vitest";
import { ValidationError, NotFoundError } from "@/lib/data";
import { createLocalRepository } from "@/lib/data/local";
import { NOTE_MAX, isSealed, notesSummary, validateNoteInput } from "@/lib/data/notes";
import { createSupabaseRepository } from "@/lib/data/supabase";
import { createFakeSupabase } from "./fake-supabase";

const WORLD = "11111111-1111-1111-1111-111111111111";

describe("note rules", () => {
  it("trims, and refuses empty or over-long notes", () => {
    expect(validateNoteInput({ body: "  hi  " })).toEqual({ body: "hi" });
    expect(() => validateNoteInput({ body: "   " })).toThrow(ValidationError);
    expect(() => validateNoteInput({ body: "x".repeat(NOTE_MAX + 1) })).toThrow(/under 500/);
    expect(validateNoteInput({ body: "x".repeat(NOTE_MAX) }).body).toHaveLength(NOTE_MAX);
  });

  it("seals only a partner's unopened note, and never mentions unread in the summary", () => {
    expect(isSealed({ mine: false, openedAt: null })).toBe(true);
    expect(isSealed({ mine: false, openedAt: "2026-12-09" })).toBe(false);
    expect(isSealed({ mine: true, openedAt: null })).toBe(false);
    expect(notesSummary(0).blurb).toMatch(/No notes yet/);
    expect(notesSummary(1).blurb).toBe("1 note tucked away");
    expect(notesSummary(3).blurb).toBe("3 notes tucked away");
  });
});

describe("notes on this device", () => {
  it("keeps, lists newest first, summarises and takes back", async () => {
    const repo = createLocalRepository();
    expect(await repo.listNotes()).toEqual([]);
    const a = await repo.createNote({ body: "First" });
    await new Promise((r) => setTimeout(r, 5));
    await repo.createNote({ body: "Second" });
    expect((await repo.listNotes()).map((n) => n.body)).toEqual(["Second", "First"]);
    expect((await repo.getSectionSummaries()).find((s) => s.key === "notes")?.count).toBe(2);
    await repo.deleteNote(a.id);
    expect(await repo.listNotes()).toHaveLength(1);
    await expect(repo.deleteNote(a.id)).rejects.toThrow(NotFoundError);
    await expect(repo.createNote({ body: "" })).rejects.toThrow(ValidationError);
  });

  it("is saved and comes back after a reload", async () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
    const one = createLocalRepository(storage);
    await one.createNote({ body: "Kept" });
    const two = createLocalRepository(storage);
    two.reloadFromStorage();
    expect((await two.listNotes()).map((n) => n.body)).toEqual(["Kept"]);
  });
});

describe("notes in a shared world", () => {
  let fake: ReturnType<typeof createFakeSupabase>;
  let alice: ReturnType<typeof createSupabaseRepository>;
  let ben: ReturnType<typeof createSupabaseRepository>;
  beforeEach(() => {
    fake = createFakeSupabase();
    alice = createSupabaseRepository(fake.client, WORLD, "alice");
    ben = createSupabaseRepository(fake.client, WORLD, "ben");
  });

  it("shows a note to the partner sealed until opened, with the author's name", async () => {
    await fake.client
      .from("world_members")
      .insert({ world_id: WORLD, user_id: "alice", display_name: "Del" });
    await fake.client
      .from("world_members")
      .insert({ world_id: WORLD, user_id: "ben", display_name: null });
    const made = await alice.createNote({ body: "  Back soon  " });
    expect(made).toMatchObject({
      body: "Back soon",
      mine: true,
      authorName: "Del",
      openedAt: null,
    });

    const [seen] = await ben.listNotes();
    expect(seen).toMatchObject({ mine: false, authorName: "Del", openedAt: null });
    expect(isSealed(seen)).toBe(true);

    const opened = await ben.openNote(seen.id);
    expect(opened.openedAt).not.toBeNull();
    expect((await alice.listNotes())[0].openedAt).not.toBeNull();
    expect((await alice.getSectionSummaries()).find((s) => s.key === "notes")?.count).toBe(1);
  });

  it("opening your own note does nothing, and a missing one is not found", async () => {
    const n = await alice.createNote({ body: "Mine" });
    expect((await alice.openNote(n.id)).openedAt).toBeNull();
    await expect(ben.openNote("nope")).rejects.toThrow(NotFoundError);
  });

  it("takes a note back, and validates before saving", async () => {
    const n = await alice.createNote({ body: "Oops" });
    await alice.deleteNote(n.id);
    expect(await alice.listNotes()).toEqual([]);
    await expect(alice.createNote({ body: " " })).rejects.toThrow(ValidationError);
  });
});
