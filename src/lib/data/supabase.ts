import type { SupabaseClient } from "@supabase/supabase-js";
import { NotFoundError, ValidationError } from "./errors";
import { adventureToInput, emptyAdventureInput, validateAdventureInput } from "./adventures";
import { collectionsSummary, validateCollectionInput, validateItemInput } from "./collections";
import { notesSummary, validateNoteInput } from "./notes";
import { byNewest, deriveActivity, deriveSummaries, deriveWorld } from "./derive";
import { WORLD_BASE } from "./local";
import {
  emptyMemoryInput,
  memoryToInput,
  validateAlbumInput,
  validateMemoryInput,
  validatePlacement,
} from "./memories";
import type { ShrimplyRepository } from "./repository";
import {
  adventureValues,
  dataUrlToBlob,
  extensionFor,
  toAdventure,
  toAlbum,
  toCollection,
  toCollectionItem,
  toMemory,
  toNote,
  toTerrarium,
  type AdventureRow,
  type AlbumRow,
  type CollectionItemRow,
  type CollectionRow,
  type MemoryRow,
  type NoteRow,
  type TerrariumRow,
} from "./supabase-map";
import type { Memory, ShrimpColor } from "./types";
import { validateShrimpColor, validateTankName } from "./terrariums";

const BUCKET = "photos";
const TABLES = [
  "adventures",
  "albums",
  "memories",
  "world_members",
  "terrariums",
  "notes",
  "collections",
  "collection_items",
] as const;
const PLACEHOLDER_PHOTO = "data:image/jpeg;base64,";

type Result<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;

async function must<T>(q: Result<T>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as T;
}

/**
 * The shared, real repository: one world's data in Supabase. Access is enforced in the
 * database by row-level security (see supabase/migrations), not just by this code.
 */
export function createSupabaseRepository(
  client: SupabaseClient,
  worldId: string,
  userId: string | null = null,
): ShrimplyRepository {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  let channel: ReturnType<SupabaseClient["channel"]> | null = null;

  /** Signed links are remembered both ways, so an unchanged photo isn't re-uploaded on edit. */
  const urlByPath = new Map<string, string>();
  const pathByUrl = new Map<string, string>();

  async function sign(paths: string[]) {
    const missing = [...new Set(paths)].filter((p) => !urlByPath.has(p));
    if (missing.length) {
      const signed = await must(client.storage.from(BUCKET).createSignedUrls(missing, 60 * 60 * 6));
      for (const s of signed ?? []) {
        if (s.path && s.signedUrl) {
          urlByPath.set(s.path, s.signedUrl);
          pathByUrl.set(s.signedUrl, s.path);
        }
      }
    }
    return urlByPath;
  }

  const memoryRows = async () =>
    must<MemoryRow[]>(client.from("memories").select("*").eq("world_id", worldId));
  const adventureRows = async () =>
    must<AdventureRow[]>(client.from("adventures").select("*").eq("world_id", worldId));

  const noteRows = async () =>
    must<NoteRow[]>(client.from("notes").select("*").eq("world_id", worldId));

  const collectionRows = async () =>
    must<CollectionRow[]>(client.from("collections").select("*").eq("world_id", worldId));
  const itemRows = async () =>
    must<CollectionItemRow[]>(client.from("collection_items").select("*").eq("world_id", worldId));

  async function memberNames() {
    const rows = await must<{ user_id: string; display_name: string | null }[]>(
      client.from("world_members").select("user_id, display_name").eq("world_id", worldId),
    );
    return new Map(
      rows.flatMap((r) =>
        r.display_name?.trim() ? [[r.user_id, r.display_name.trim()] as const] : [],
      ),
    );
  }

  async function loadMemories(): Promise<Memory[]> {
    const rows = await memoryRows();
    const urls = await sign(rows.flatMap((r) => r.photo_paths ?? []));
    return rows.map((r) => toMemory(r, urls)).sort(byNewest);
  }

  /** For the home screen: it only needs to know *whether* a memory has photos, not show them. */
  async function loadMemoriesWithoutPhotos(): Promise<Memory[]> {
    const rows = await memoryRows();
    const placeholder = new Map(
      rows.flatMap((r) => r.photo_paths ?? []).map((p) => [p, PLACEHOLDER_PHOTO]),
    );
    return rows.map((r) => toMemory(r, placeholder));
  }

  /** Every tank, making the first one if this world has none yet. */
  async function tankRows(): Promise<TerrariumRow[]> {
    const read = () =>
      must<TerrariumRow[]>(
        client.from("terrariums").select("*").eq("world_id", worldId).order("started_at"),
      );
    let rows = await read();
    if (!rows.some((r) => !r.closed_at)) {
      await must(client.rpc("current_terrarium", { w: worldId }));
      rows = await read();
    }
    return rows;
  }

  const countsByTank = (rows: MemoryRow[], tanks: TerrariumRow[]) => {
    const open = tanks.find((t) => !t.closed_at)?.id;
    const counts = new Map<string, number>();
    for (const r of rows) {
      const id = r.terrarium_id ?? open;
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  };

  async function adventureById(id: string) {
    const rows = await must<AdventureRow[]>(
      client.from("adventures").select("*").eq("world_id", worldId).eq("id", id).limit(1),
    );
    if (!rows.length) throw new NotFoundError("Adventure", id);
    return toAdventure(rows[0]);
  }

  async function memoryRowById(id: string) {
    const rows = await must<MemoryRow[]>(
      client.from("memories").select("*").eq("world_id", worldId).eq("id", id).limit(1),
    );
    if (!rows.length) throw new NotFoundError("Memory", id);
    return rows[0];
  }

  async function references(keepAdventureId: string | null) {
    const [albums, adventures] = await Promise.all([
      must<{ id: string }[]>(client.from("albums").select("id").eq("world_id", worldId)),
      must<{ id: string; status: string }[]>(
        client.from("adventures").select("id, status").eq("world_id", worldId),
      ),
    ]);
    return {
      albumIds: new Set(albums.map((a) => a.id)),
      completedAdventureIds: new Set(
        adventures
          .filter((a) => a.status === "completed" || a.id === keepAdventureId)
          .map((a) => a.id),
      ),
    };
  }

  async function uploadPhoto(memoryId: string, dataUrl: string): Promise<string> {
    const blob = dataUrlToBlob(dataUrl);
    const path = `${worldId}/${memoryId}/${crypto.randomUUID()}.${extensionFor(blob.type)}`;
    const { error } = await client.storage
      .from(BUCKET)
      .upload(path, blob, { contentType: blob.type });
    if (error) throw new Error(`Couldn't save the photo: ${error.message}`);
    return path;
  }

  const removePhotos = async (paths: string[]) => {
    if (paths.length) await client.storage.from(BUCKET).remove(paths); // best effort
  };

  const memoryValues = (v: ReturnType<typeof validateMemoryInput>, photoPaths: string[]) => ({
    title: v.title,
    caption: v.caption,
    body: v.body,
    date: v.date,
    location: v.location,
    tags: v.tags,
    album_id: v.albumId,
    adventure_id: v.adventureId,
    photo_paths: photoPaths,
    art: v.art,
    keepsake: v.keepsake,
    sketch: v.sketch ?? null,
  });

  const repo: ShrimplyRepository = {
    mode: "live",

    async getWorld(terrariumId) {
      const tanks = await tankRows();
      const tank = terrariumId
        ? tanks.find((t) => t.id === terrariumId)
        : tanks.find((t) => !t.closed_at);
      if (!tank) throw new NotFoundError("Terrarium", terrariumId ?? "");
      const open = tanks.find((t) => !t.closed_at)?.id;
      const memories = (await loadMemoriesWithoutPhotos()).filter(
        (m) => (m.terrariumId ?? open) === tank.id,
      );
      return deriveWorld(WORLD_BASE, memories, toTerrarium(tank, userId, memories.length));
    },

    async listTerrariums() {
      const [tanks, rows] = await Promise.all([tankRows(), memoryRows()]);
      const counts = countsByTank(rows, tanks);
      const open = tanks.filter((t) => !t.closed_at);
      const closed = tanks
        .filter((t) => t.closed_at)
        .sort((a, b) => (a.closed_at! < b.closed_at! ? 1 : -1));
      return [...open, ...closed].map((t) => toTerrarium(t, userId, counts.get(t.id) ?? 0));
    },

    async closeTerrarium(name) {
      const label = validateTankName(name);
      await tankRows(); // makes sure there's an open tank to close
      const closedId = await must<string>(
        client.rpc("close_terrarium", { w: worldId, tank_name: label }),
      );
      notify();
      const [tanks, rows] = await Promise.all([tankRows(), memoryRows()]);
      const tank = tanks.find((t) => t.id === closedId)!;
      return toTerrarium(tank, userId, countsByTank(rows, tanks).get(closedId) ?? 0);
    },

    async setShrimpColor(terrariumId, color) {
      const next: ShrimpColor = validateShrimpColor(color);
      if (!userId) throw new Error("Sign in to choose your shrimp's colour.");
      const tank = (await tankRows()).find((t) => t.id === terrariumId);
      if (!tank) throw new NotFoundError("Terrarium", terrariumId);
      if (tank.closed_at) throw new ValidationError({ color: "That terrarium is closed" });
      const [saved] = await must<TerrariumRow[]>(
        client
          .from("terrariums")
          .update({ shrimp_colors: { ...(tank.shrimp_colors ?? {}), [userId]: next } })
          .eq("world_id", worldId)
          .eq("id", terrariumId)
          .select(),
      );
      notify();
      const rows = await memoryRows();
      return toTerrarium(saved, userId, countsByTank(rows, [saved]).get(saved.id) ?? 0);
    },

    async getSectionSummaries() {
      const [adventures, memories, notes, collections, items] = await Promise.all([
        adventureRows(),
        memoryRows(),
        noteRows(),
        collectionRows(),
        itemRows(),
      ]);
      return deriveSummaries(adventures.map(toAdventure), memories.length, [
        notesSummary(notes.length),
        collectionsSummary(collections.length, items.length),
      ]);
    },

    async getRecentActivity(limit = 5) {
      const [adventures, memories] = await Promise.all([adventureRows(), memoryRows()]);
      return deriveActivity(
        adventures.map(toAdventure),
        memories.map((m) => ({ id: m.id, title: m.title, date: m.date })),
        [],
        limit,
      );
    },

    /* ----------------------------- adventures ----------------------------- */

    async listAdventures() {
      return (await adventureRows())
        .map(toAdventure)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },

    async createAdventure(input) {
      const value = validateAdventureInput({ ...emptyAdventureInput(), ...input });
      if (value.status === "completed") {
        throw new ValidationError({ status: "Add it first, then mark it done" });
      }
      const [row] = await must<AdventureRow[]>(
        client
          .from("adventures")
          .insert({ ...adventureValues(value), world_id: worldId })
          .select(),
      );
      notify();
      return toAdventure(row);
    },

    async updateAdventure(id, patch) {
      const current = await adventureById(id);
      const value = validateAdventureInput({ ...adventureToInput(current), ...patch });
      if (value.status === "completed" && current.status !== "completed") {
        throw new ValidationError({ status: "Use “Mark done” to complete an adventure" });
      }
      const completedDate = value.status === "completed" ? current.completedDate : null;
      const [row] = await must<AdventureRow[]>(
        client
          .from("adventures")
          .update({ ...adventureValues(value), completed_date: completedDate })
          .eq("world_id", worldId)
          .eq("id", id)
          .select(),
      );
      notify();
      return toAdventure(row);
    },

    async deleteAdventure(id) {
      await adventureById(id);
      // The database clears any memory's link to it (on delete set null); the memories stay.
      await must(client.from("adventures").delete().eq("world_id", worldId).eq("id", id));
      notify();
    },

    async completeAdventure(id, completedOn) {
      const current = await adventureById(id);
      if (current.status === "completed") return current;
      const [row] = await must<AdventureRow[]>(
        client
          .from("adventures")
          .update({ status: "completed", completed_date: completedOn })
          .eq("world_id", worldId)
          .eq("id", id)
          .select(),
      );
      notify();
      return toAdventure(row);
    },

    /* ------------------------------ memories ------------------------------ */

    async listMembers() {
      const rows = await must<{ user_id: string; display_name: string | null }[]>(
        client.from("world_members").select("user_id, display_name").eq("world_id", worldId),
      );
      return rows
        .map((r) => ({
          userId: r.user_id,
          isMe: r.user_id === userId,
          name: r.display_name?.trim() || (r.user_id === userId ? "You" : "Your partner"),
        }))
        .sort((a, b) => Number(b.isMe) - Number(a.isMe));
    },

    async listCollections() {
      const [cols, items, names] = await Promise.all([collectionRows(), itemRows(), memberNames()]);
      return cols
        .map((c) =>
          toCollection(
            c,
            items
              .filter((i) => i.collection_id === c.id)
              .map((i) => toCollectionItem(i, userId, names)),
          ),
        )
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },

    async createCollection(input) {
      const existing = (await collectionRows()).map((c) => c.name);
      const value = validateCollectionInput(input, existing);
      const [row] = await must<CollectionRow[]>(
        client
          .from("collections")
          .insert({ world_id: worldId, ...value })
          .select(),
      );
      notify();
      return toCollection(row, []);
    },

    async deleteCollection(id) {
      await must(client.from("collections").delete().eq("world_id", worldId).eq("id", id));
      notify();
    },

    async addCollectionItem(collectionId, input) {
      const value = validateItemInput(
        input,
        (await memoryRows()).map((m) => m.id),
      );
      if (!(await collectionRows()).some((c) => c.id === collectionId))
        throw new NotFoundError("Collection", collectionId);
      const [row] = await must<CollectionItemRow[]>(
        client
          .from("collection_items")
          .insert({
            world_id: worldId,
            collection_id: collectionId,
            added_by: userId,
            title: value.title,
            note: value.note,
            memory_id: value.memoryId,
          })
          .select(),
      );
      notify();
      return toCollectionItem(row, userId, await memberNames());
    },

    async deleteCollectionItem(collectionId, itemId) {
      await must(
        client
          .from("collection_items")
          .delete()
          .eq("world_id", worldId)
          .eq("collection_id", collectionId)
          .eq("id", itemId),
      );
      notify();
    },

    async listNotes() {
      const [rows, names] = await Promise.all([noteRows(), memberNames()]);
      return rows
        .map((r) => toNote(r, userId, names))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    },

    async createNote(input) {
      const { body } = validateNoteInput(input);
      if (!userId) throw new Error("Sign in to leave a note.");
      const [row] = await must<NoteRow[]>(
        client.from("notes").insert({ world_id: worldId, author_id: userId, body }).select(),
      );
      notify();
      return toNote(row, userId, await memberNames());
    },

    async openNote(id) {
      const rows = await noteRows();
      const row = rows.find((r) => r.id === id);
      if (!row) throw new NotFoundError("Note", id);
      if (row.author_id !== userId && !row.opened_at) {
        await must(client.rpc("open_note", { note_id: id }));
        row.opened_at = new Date().toISOString();
        notify();
      }
      return toNote(row, userId, await memberNames());
    },

    async deleteNote(id) {
      await must(client.from("notes").delete().eq("world_id", worldId).eq("id", id));
      notify();
    },

    async listMemories() {
      return loadMemories();
    },

    async createMemory(input) {
      const value = validateMemoryInput(
        { ...emptyMemoryInput(), ...input },
        await references(null),
      );
      const id = crypto.randomUUID();
      const uploaded: string[] = [];
      try {
        for (const photo of value.photos) uploaded.push(await uploadPhoto(id, photo));
        const [row] = await must<MemoryRow[]>(
          client
            .from("memories")
            .insert({ id, world_id: worldId, ...memoryValues(value, uploaded) })
            .select(),
        );
        const urls = await sign(row.photo_paths);
        notify();
        return toMemory(row, urls);
      } catch (e) {
        await removePhotos(uploaded);
        throw e;
      }
    },

    async updateMemory(id, patch) {
      const row = await memoryRowById(id);
      const urls = await sign(row.photo_paths);
      const current = toMemory(row, urls);
      const merged = { ...memoryToInput(current), ...patch };
      const keep = merged.adventureId === current.adventureId ? current.adventureId : null;
      // Photos already stored are valid as they are; only new ones need checking.
      const value = validateMemoryInput(
        { ...merged, photos: merged.photos.map((p) => (pathByUrl.has(p) ? PLACEHOLDER_PHOTO : p)) },
        await references(keep),
      );

      const uploaded: string[] = [];
      try {
        const finalPaths: string[] = [];
        for (const photo of merged.photos) {
          const known = pathByUrl.get(photo);
          if (known) finalPaths.push(known);
          else {
            const path = await uploadPhoto(id, photo);
            uploaded.push(path);
            finalPaths.push(path);
          }
        }
        const [saved] = await must<MemoryRow[]>(
          client
            .from("memories")
            .update(memoryValues(value, finalPaths))
            .eq("world_id", worldId)
            .eq("id", id)
            .select(),
        );
        await removePhotos(row.photo_paths.filter((p) => !finalPaths.includes(p)));
        const fresh = await sign(saved.photo_paths);
        notify();
        return toMemory(saved, fresh);
      } catch (e) {
        await removePhotos(uploaded);
        throw e;
      }
    },

    async moveKeepsake(id, placement) {
      const spot = validatePlacement(placement);
      const [saved] = await must<MemoryRow[]>(
        client
          .from("memories")
          .update({ terrarium_x: spot?.x ?? null, terrarium_y: spot?.y ?? null })
          .eq("world_id", worldId)
          .eq("id", id)
          .select(),
      );
      if (!saved) throw new NotFoundError("Memory", id);
      notify();
      return toMemory(saved, await sign(saved.photo_paths));
    },

    async deleteMemory(id) {
      const row = await memoryRowById(id);
      await must(client.from("memories").delete().eq("world_id", worldId).eq("id", id));
      await removePhotos(row.photo_paths);
      notify();
    },

    async listAlbums() {
      const rows = await must<AlbumRow[]>(
        client.from("albums").select("*").eq("world_id", worldId).order("created_at"),
      );
      return rows.map(toAlbum);
    },

    async createAlbum(input) {
      const existing = await must<{ name: string }[]>(
        client.from("albums").select("name").eq("world_id", worldId),
      );
      const value = validateAlbumInput(
        input,
        existing.map((a) => a.name),
      );
      const [row] = await must<AlbumRow[]>(
        client
          .from("albums")
          .insert({ ...value, world_id: worldId })
          .select(),
      );
      notify();
      return toAlbum(row);
    },

    async deleteAlbum(id) {
      const rows = await must<{ id: string }[]>(
        client.from("albums").select("id").eq("world_id", worldId).eq("id", id).limit(1),
      );
      if (!rows.length) throw new NotFoundError("Album", id);
      await must(client.from("albums").delete().eq("world_id", worldId).eq("id", id));
      notify();
    },

    /* ------------------------------ plumbing ------------------------------ */

    subscribe(listener) {
      listeners.add(listener);
      if (!channel) {
        // Changes your partner makes arrive here, so both of you see the same world.
        const ch = client.channel(`world:${worldId}`);
        for (const table of TABLES) {
          ch.on(
            "postgres_changes",
            { event: "*", schema: "public", table, filter: `world_id=eq.${worldId}` },
            notify,
          );
        }
        ch.subscribe();
        channel = ch;
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && channel) {
          void client.removeChannel(channel);
          channel = null;
        }
      };
    },
  };

  return repo;
}
