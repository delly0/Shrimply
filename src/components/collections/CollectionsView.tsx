"use client";

import Link from "next/link";
import { useState } from "react";
import { useRepoQuery, useRepository } from "@/lib/data/client";
import {
  COLLECTION_DESC_MAX,
  COLLECTION_NAME_MAX,
  ITEM_NOTE_MAX,
  ITEM_TITLE_MAX,
} from "@/lib/data/collections";
import { ValidationError } from "@/lib/data/errors";
import type { Collection, Memory } from "@/lib/data/types";
import { Glass } from "@/components/ui/Glass";
import { Field } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { SectionIcon } from "@/components/ui/SectionIcon";
import { useToast } from "@/components/ui/Toast";
import { btnGhost, btnPrimary, btnQuiet, inputCls } from "@/components/ui/styles";

export function CollectionsView() {
  const repo = useRepository();
  const toast = useToast();
  const colQ = useRepoQuery((r) => r.listCollections());
  const memQ = useRepoQuery((r) => r.listMemories());
  const memories = memQ.data ?? [];
  const collections = colQ.data ?? [];

  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ name: "", description: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<Collection | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const made = await repo.createCollection(draft);
      setCreating(false);
      setDraft({ name: "", description: "" });
      setErrors({});
      toast({ title: `Started “${made.name}”` });
    } catch (err) {
      setErrors(
        err instanceof ValidationError ? err.errors : { name: "Couldn't save that. Try again." },
      );
    }
  }

  async function remove(c: Collection) {
    try {
      await repo.deleteCollection(c.id);
      toast({ title: `Removed “${c.name}”` });
    } catch {
      toast({ title: "Couldn't remove that", body: "Try again in a moment." });
    }
    setDeleting(null);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-3 text-4xl font-medium">
            <SectionIcon name="collections" className="text-fern h-8 w-8" />
            Collections
          </h1>
          <p className="text-forest/80">Groups of things you gather together.</p>
        </div>
        <button type="button" className={btnPrimary} onClick={() => setCreating(true)}>
          Start a collection
        </button>
      </header>

      {colQ.error ? (
        <p role="alert" className="text-bark">
          Couldn&apos;t load your collections. Try refreshing.
        </p>
      ) : colQ.loading ? (
        <p className="text-forest/60">Looking…</p>
      ) : collections.length === 0 ? (
        <p className="text-forest/70">
          Nothing collected yet. Favourite cafes, songs, walks, whatever you like.
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {collections.map((c) => (
            <li key={c.id}>
              <CollectionCard collection={c} memories={memories} onDelete={() => setDeleting(c)} />
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <Modal title="Start a collection" onClose={() => setCreating(false)}>
          <form onSubmit={create} noValidate className="flex flex-col gap-4">
            <Field label="What are you collecting?" htmlFor="col-name" error={errors.name}>
              <input
                id="col-name"
                className={inputCls}
                placeholder="Favourite cafes"
                maxLength={COLLECTION_NAME_MAX + 10}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                data-autofocus
              />
            </Field>
            <Field label="A line about it (optional)" htmlFor="col-desc" error={errors.description}>
              <input
                id="col-desc"
                className={inputCls}
                maxLength={COLLECTION_DESC_MAX + 10}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <button type="button" className={btnGhost} onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button type="submit" className={btnPrimary}>
                Start it
              </button>
            </div>
          </form>
        </Modal>
      )}

      {deleting && (
        <Modal title="Remove this collection?" onClose={() => setDeleting(null)}>
          <p className="mb-4">
            “{deleting.name}” and the {deleting.items.length}{" "}
            {deleting.items.length === 1 ? "thing" : "things"} in it will go.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setDeleting(null)}>
              Keep it
            </button>
            <button type="button" className={btnPrimary} onClick={() => void remove(deleting)}>
              Remove it
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function CollectionCard({
  collection: c,
  memories,
  onDelete,
}: {
  collection: Collection;
  memories: Memory[];
  onDelete: () => void;
}) {
  const repo = useRepository();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [memoryId, setMemoryId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await repo.addCollectionItem(c.id, { title, note, memoryId: memoryId || null });
      setTitle("");
      setNote("");
      setMemoryId("");
      setErrors({});
    } catch (err) {
      setErrors(
        err instanceof ValidationError ? err.errors : { title: "Couldn't save that. Try again." },
      );
    }
  }

  async function removeItem(id: string) {
    try {
      await repo.deleteCollectionItem(c.id, id);
    } catch {
      toast({ title: "Couldn't remove that", body: "Try again in a moment." });
    }
  }

  return (
    <Glass as="article" className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-medium">{c.name}</h2>
          {c.description && <p className="text-forest/70 text-sm">{c.description}</p>}
        </div>
        <button
          type="button"
          className={btnQuiet}
          onClick={onDelete}
          aria-label={`Remove the collection ${c.name}`}
        >
          Remove
        </button>
      </div>

      {c.items.length > 0 && (
        <ul className="divide-forest/10 divide-y">
          {c.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-3 py-2">
              <div>
                <p className="font-medium">{i.title}</p>
                {i.note && <p className="text-forest/70 text-sm">{i.note}</p>}
                {i.memoryId && memories.some((m) => m.id === i.memoryId) && (
                  <p className="text-sm">
                    <Link
                      href={`/memories?open=${i.memoryId}`}
                      className="text-fern underline underline-offset-2"
                    >
                      Memory: {memories.find((m) => m.id === i.memoryId)!.title}
                    </Link>
                  </p>
                )}
                {i.addedBy && <p className="text-forest/50 text-xs">added by {i.addedBy}</p>}
              </div>
              <button
                type="button"
                className={btnQuiet}
                onClick={() => void removeItem(i.id)}
                aria-label={`Remove ${i.title} from ${c.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={add} noValidate className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="flex-1">
          <input
            aria-label={`Add to ${c.name}`}
            className={inputCls}
            placeholder="Add something"
            maxLength={ITEM_TITLE_MAX + 10}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          {errors.title && <p className="text-bark mt-1 text-xs font-medium">{errors.title}</p>}
        </div>
        <div className="flex-1">
          <input
            aria-label={`A note for ${c.name} (optional)`}
            className={inputCls}
            placeholder="A note (optional)"
            maxLength={ITEM_NOTE_MAX + 10}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {errors.note && <p className="text-bark mt-1 text-xs font-medium">{errors.note}</p>}
        </div>
        {memories.length > 0 && (
          <select
            aria-label={`Link a memory to ${c.name} (optional)`}
            className={`${inputCls} sm:max-w-44`}
            value={memoryId}
            onChange={(e) => setMemoryId(e.target.value)}
          >
            <option value="">No memory</option>
            {memories.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        )}
        <button type="submit" className={btnGhost}>
          Add
        </button>
      </form>
    </Glass>
  );
}
