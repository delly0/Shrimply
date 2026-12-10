"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRepoQuery, useRepository } from "@/lib/data/client";
import { isLocal } from "@/lib/data/repository";
import { emptyMemoryInput, memoryToInput } from "@/lib/data/memories";
import type { Memory, MemoryInput } from "@/lib/data/types";
import { formatDay, todayISO } from "@/lib/format";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Shrimp } from "@/components/world/Shrimp";
import { btnGhost, btnPrimary, inputCls } from "@/components/ui/styles";
import { MemoryCard } from "./MemoryCard";
import { MemoryDetail } from "./MemoryDetail";
import { MemoryForm } from "./MemoryForm";
import { MemoryMedia } from "./MemoryMedia";

type View = "scrapbook" | "timeline";
type Editor = { mode: "new" | "edit"; id?: string; initial: MemoryInput } | null;

const monthLabel = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export function MemoriesView() {
  const repo = useRepository();
  const toast = useToast();
  const router = useRouter();
  const params = useSearchParams();
  const memQ = useRepoQuery((r) => r.listMemories());
  const albQ = useRepoQuery((r) => r.listAlbums());
  const advQ = useRepoQuery((r) => r.listAdventures());
  const collectionsQ = useRepoQuery((r) => r.listCollections());
  const memberQ = useRepoQuery((r) => r.listMembers());

  const [view, setView] = useState<View>("scrapbook");
  const [albumId, setAlbumId] = useState<string>("all");
  const [tag, setTag] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<Editor>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Memory | null>(null);
  const [albumModal, setAlbumModal] = useState(false);
  const [albumDelete, setAlbumDelete] = useState(false);
  const [albumErr, setAlbumErr] = useState("");
  const [albumDraft, setAlbumDraft] = useState({ name: "", description: "" });

  const memories = useMemo(() => memQ.data ?? [], [memQ.data]);
  const albums = useMemo(() => albQ.data ?? [], [albQ.data]);
  const adventures = useMemo(() => advQ.data ?? [], [advQ.data]);
  const loading = memQ.loading || albQ.loading || advQ.loading;
  const error = memQ.error || albQ.error || advQ.error;

  const keptBy = (m: Memory) =>
    m.createdBy ? memberQ.data?.find((p) => p.userId === m.createdBy)?.name : undefined;
  const adventureById = (id: string | null) => adventures.find((a) => a.id === id);
  const albumById = (id: string | null) => albums.find((a) => a.id === id);

  /** Adventures a memory can link to: completed ones, plus the one it already has. */
  const linkable = (current: string | null) =>
    adventures.filter((a) => a.status === "completed" || a.id === current);

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of memories) for (const t of m.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10);
  }, [memories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return memories.filter(
      (m) =>
        (albumId === "all" || m.albumId === albumId) &&
        (tag === "all" || m.tags.includes(tag)) &&
        (!q ||
          [m.title, m.caption, m.body, m.location, ...m.tags].some((t) =>
            t.toLowerCase().includes(q),
          )),
    );
  }, [memories, albumId, tag, query]);

  const months = useMemo(() => {
    const groups: { label: string; items: Memory[] }[] = [];
    for (const m of visible) {
      const label = monthLabel(m.date);
      const last = groups[groups.length - 1];
      if (last?.label === label) last.items.push(m);
      else groups.push({ label, items: [m] });
    }
    return groups;
  }, [visible]);

  /* Deep links: ?from=<adventureId> starts a memory, ?open=<memoryId> opens one. */
  const from = params.get("from");
  const open = params.get("open");
  const token = from || open ? `${from ?? ""}|${open ?? ""}` : "";
  const [handled, setHandled] = useState("");
  if (token && !loading && handled !== token) {
    // Adjusting state while rendering is the supported way to react to new inputs.
    setHandled(token);
    const a = from ? adventures.find((x) => x.id === from && x.status === "completed") : undefined;
    if (a) {
      setEditor({
        mode: "new",
        initial: {
          ...emptyMemoryInput(todayISO()),
          title: a.title,
          date: a.completedDate ?? todayISO(),
          location: a.location,
          adventureId: a.id,
        },
      });
    } else if (!from && open && memories.some((m) => m.id === open)) {
      setOpenId(open);
    }
  }
  useEffect(() => {
    if (token && !loading) router.replace("/memories");
  }, [token, loading, router]);

  const openMemory = memories.find((m) => m.id === openId);
  const selectedAlbum = albumById(albumId === "all" ? null : albumId);

  const warnIfUnsaved = () => {
    if (isLocal(repo) && repo.saveFailed)
      toast({
        title: "Saved for this visit only",
        body: "Your browser's storage is full or blocked, so this won't be here next time.",
      });
  };

  async function save(input: MemoryInput, newAlbumName: string | null) {
    if (!editor) return;
    let value = input;
    if (newAlbumName !== null) {
      const album = await repo.createAlbum({ name: newAlbumName, description: "" });
      value = { ...input, albumId: album.id };
    }
    if (editor.mode === "new") {
      const created = await repo.createMemory(value);
      toast({ title: `Kept “${created.title}”`, body: "Added to your scrapbook." });
    } else if (editor.id) {
      const updated = await repo.updateMemory(editor.id, value);
      toast({ title: `Saved “${updated.title}”` });
    }
    setEditor(null);
    setOpenId(null);
    warnIfUnsaved();
  }

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    setOpenId(null);
    try {
      await repo.deleteMemory(target.id);
      toast({ title: `Removed “${target.title}”` });
    } catch {
      toast({ title: "Couldn't remove that", body: "It may already be gone." });
    }
  }

  async function createAlbum(e: React.FormEvent) {
    e.preventDefault();
    try {
      const a = await repo.createAlbum(albumDraft);
      setAlbumModal(false);
      setAlbumDraft({ name: "", description: "" });
      setAlbumErr("");
      setAlbumId(a.id);
      toast({ title: `Started the “${a.name}” album` });
      warnIfUnsaved();
    } catch (err) {
      const errors = (err as { errors?: Record<string, string> }).errors;
      setAlbumErr(errors?.name ?? errors?.description ?? "Couldn't create that album.");
    }
  }

  async function deleteAlbum() {
    if (!selectedAlbum) return;
    const target = selectedAlbum;
    setAlbumDelete(false);
    setAlbumId("all");
    try {
      await repo.deleteAlbum(target.id);
      toast({
        title: `Removed the “${target.name}” album`,
        body: "Its memories are still in your scrapbook.",
      });
    } catch {
      toast({ title: "Couldn't remove that album" });
    }
  }

  const chip = (active: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm transition ${active ? "border-forest bg-forest text-ivory" : "border-forest/20 hover:bg-water/50"}`;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-medium md:text-5xl">Memories</h1>
          <p className="font-hand text-fern mt-1 text-2xl">Little moments, kept.</p>
        </div>
        <button
          type="button"
          className={btnPrimary}
          onClick={() => setEditor({ mode: "new", initial: emptyMemoryInput(todayISO()) })}
        >
          Keep a memory
        </button>
      </header>

      <div className="flex flex-col gap-3">
        <div
          role="group"
          aria-label="Filter by album"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={albumId === "all"}
            className={chip(albumId === "all")}
            onClick={() => setAlbumId("all")}
          >
            All memories <span className="opacity-70">{memories.length}</span>
          </button>
          {albums.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={albumId === a.id}
              className={chip(albumId === a.id)}
              onClick={() => setAlbumId(a.id)}
            >
              {a.name}{" "}
              <span className="opacity-70">
                {memories.filter((m) => m.albumId === a.id).length}
              </span>
            </button>
          ))}
          <button
            type="button"
            className="text-fern text-sm underline underline-offset-2"
            onClick={() => setAlbumModal(true)}
          >
            New album
          </button>
          {selectedAlbum && (
            <button
              type="button"
              className="text-forest/70 text-sm underline underline-offset-2"
              onClick={() => setAlbumDelete(true)}
            >
              Delete this album
            </button>
          )}
        </div>
        {selectedAlbum?.description && (
          <p className="text-forest/70 text-sm">{selectedAlbum.description}</p>
        )}

        {topTags.length > 0 && (
          <div role="group" aria-label="Filter by tag" className="flex flex-wrap gap-2">
            {topTags.map(([t, n]) => (
              <button
                key={t}
                type="button"
                aria-pressed={tag === t}
                onClick={() => setTag(tag === t ? "all" : t)}
                className={`rounded-full px-3 py-1 text-xs transition ${tag === t ? "bg-forest text-ivory" : "bg-sage/40 hover:bg-sage/60"}`}
              >
                #{t} <span className="opacity-70">{n}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <label className="sr-only" htmlFor="mem-search">
            Search memories
          </label>
          <input
            id="mem-search"
            type="search"
            className={`${inputCls} max-w-xs`}
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div role="group" aria-label="View" className="ml-auto flex gap-2">
            {(["scrapbook", "timeline"] as View[]).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                className={chip(view === v)}
                onClick={() => setView(v)}
              >
                {v === "scrapbook" ? "Scrapbook" : "Timeline"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="border-terracotta/40 bg-terracotta/15 rounded-2xl border p-4 text-sm"
        >
          We couldn&apos;t load your memories. Try refreshing the page.
        </p>
      )}
      {loading && !error && (
        <p className="text-forest/70" role="status">
          Opening the scrapbook…
        </p>
      )}

      {!loading && !error && visible.length === 0 && (
        <div
          className="flex flex-col items-center gap-3 py-10 text-center"
          data-testid="empty-state"
        >
          <Shrimp mood="curious" className="animate-drift h-16 w-24" />
          <p className="text-forest/80 max-w-sm">
            {memories.length > 0
              ? "Nothing matches that. Try clearing the search or filters."
              : "No memories yet. Keep the first one, or finish an adventure and keep it from there."}
          </p>
        </div>
      )}

      {!loading && visible.length > 0 && view === "scrapbook" && (
        <ul className="columns-1 gap-6 sm:columns-2 lg:columns-3" aria-label="Memories">
          {visible.map((m) => (
            <li key={m.id} className="mb-8 break-inside-avoid pt-2">
              <MemoryCard memory={m} keptBy={keptBy(m)} onOpen={(x) => setOpenId(x.id)} />
            </li>
          ))}
        </ul>
      )}

      {!loading && visible.length > 0 && view === "timeline" && (
        <div className="flex flex-col gap-8">
          {months.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="text-xl">{g.label}</h2>
              <ol className="border-forest/15 mt-3 flex flex-col gap-3 border-l-2 pl-5">
                {g.items.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(m.id)}
                      aria-label={`Open memory: ${m.title}`}
                      className="shadow-glass bg-ivory/80 flex w-full items-center gap-4 rounded-2xl p-3 text-left transition hover:-translate-y-0.5"
                    >
                      <span className="block size-16 shrink-0 overflow-hidden rounded-lg">
                        <MemoryMedia memory={m} />
                      </span>
                      <span className="min-w-0">
                        <span className="text-forest/60 block text-xs">
                          {formatDay(m.date)}
                          {m.location ? ` · ${m.location}` : ""}
                          {keptBy(m) ? ` · Kept by ${keptBy(m)}` : ""}
                        </span>
                        <span className="block font-serif text-lg leading-snug">{m.title}</span>
                        {m.caption && (
                          <span className="text-forest/70 block truncate text-sm">{m.caption}</span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {repo.mode === "local" && (
        <p className="border-forest/10 text-forest/70 border-t pt-4 text-sm">
          For now, memories and photos are saved on this device only.
        </p>
      )}

      {openMemory && !editor && !deleting && (
        <MemoryDetail
          memory={openMemory}
          album={albumById(openMemory.albumId)}
          adventure={adventureById(openMemory.adventureId)}
          keptBy={keptBy(openMemory)}
          collections={(collectionsQ.data ?? [])
            .filter((c) => c.items.some((i) => i.memoryId === openMemory.id))
            .map((c) => c.name)}
          onClose={() => setOpenId(null)}
          onEdit={(m) => {
            setEditor({ mode: "edit", id: m.id, initial: memoryToInput(m) });
          }}
          onDelete={setDeleting}
        />
      )}

      {editor && (
        <Modal
          title={editor.mode === "new" ? "Keep a memory" : "Edit memory"}
          onClose={() => setEditor(null)}
        >
          <MemoryForm
            initial={editor.initial}
            albums={albums}
            adventures={linkable(editor.initial.adventureId)}
            submitLabel={editor.mode === "new" ? "Keep it" : "Save changes"}
            onSubmit={save}
            onCancel={() => setEditor(null)}
          />
        </Modal>
      )}

      {deleting && (
        <Modal title="Remove this memory?" onClose={() => setDeleting(null)}>
          <p className="text-forest/80 text-sm">
            “{deleting.title}” will be removed. This can&apos;t be undone.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className={btnGhost}
              data-autofocus
              onClick={() => setDeleting(null)}
            >
              Keep it
            </button>
            <button type="button" className={btnPrimary} onClick={confirmDelete}>
              Remove
            </button>
          </div>
        </Modal>
      )}

      {albumModal && (
        <Modal title="New album" onClose={() => setAlbumModal(false)}>
          <form onSubmit={createAlbum} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <label htmlFor="album-name" className="text-sm font-medium">
                Album name
              </label>
              <input
                id="album-name"
                data-autofocus
                className={inputCls}
                maxLength={40}
                value={albumDraft.name}
                onChange={(e) => setAlbumDraft((d) => ({ ...d, name: e.target.value }))}
                aria-invalid={albumErr ? true : undefined}
                aria-describedby={albumErr ? "album-name-error" : undefined}
              />
              {albumErr && (
                <p id="album-name-error" className="text-bark text-xs font-medium">
                  {albumErr}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="album-desc" className="text-sm font-medium">
                A line about it (optional)
              </label>
              <input
                id="album-desc"
                className={inputCls}
                maxLength={160}
                value={albumDraft.description}
                onChange={(e) => setAlbumDraft((d) => ({ ...d, description: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setAlbumModal(false)}>
                Cancel
              </button>
              <button type="submit" className={btnPrimary}>
                Create album
              </button>
            </div>
          </form>
        </Modal>
      )}

      {albumDelete && selectedAlbum && (
        <Modal title="Delete this album?" onClose={() => setAlbumDelete(false)}>
          <p className="text-forest/80 text-sm">
            The “{selectedAlbum.name}” album will be removed. Its memories stay in your scrapbook.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className={btnGhost}
              data-autofocus
              onClick={() => setAlbumDelete(false)}
            >
              Keep it
            </button>
            <button type="button" className={btnPrimary} onClick={deleteAlbum}>
              Delete album
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
