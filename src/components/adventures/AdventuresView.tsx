"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRepoQuery, useRepository } from "@/lib/data/client";
import { isLocal } from "@/lib/data/repository";
import {
  IDEAS,
  LISTS,
  listLabel,
  STATUSES,
  categoriesIn,
  adventureToInput,
  emptyAdventureInput,
} from "@/lib/data/adventures";
import type {
  Adventure,
  AdventureCategory,
  AdventureInput,
  AdventureList,
  AdventureStatus,
} from "@/lib/data/types";
import { todayISO } from "@/lib/format";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Shrimp } from "@/components/world/Shrimp";
import { btnGhost, btnPrimary, inputCls } from "@/components/ui/styles";
import { AdventureCard } from "./AdventureCard";
import { AdventureForm } from "./AdventureForm";
import { Timeline } from "./Timeline";

type StatusFilter = "all" | AdventureStatus;
type Editor = {
  mode: "new" | "edit";
  id?: string;
  initial: AdventureInput;
  completed: boolean;
} | null;

const RANK: Record<AdventureStatus, number> = { planned: 0, wishlist: 1, completed: 2 };

function sortAdventures(list: Adventure[]): Adventure[] {
  return [...list].sort((a, b) => {
    if (a.status !== b.status) return RANK[a.status] - RANK[b.status];
    if (a.status === "planned")
      return (a.proposedDate ?? "9999") < (b.proposedDate ?? "9999") ? -1 : 1;
    if (a.status === "completed") return (a.completedDate ?? "") < (b.completedDate ?? "") ? 1 : -1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });
}

const EMPTY_COPY: Record<StatusFilter, string> = {
  all: "Nothing here yet. Add the first little thing to look forward to.",
  wishlist: "Your wishlist is empty. What would you love to do someday?",
  planned: "Nothing planned yet. Pick something from the wishlist and give it a date.",
  completed: "Nothing completed yet. Your first one will land on the timeline.",
};

export function AdventuresView() {
  const repo = useRepository();
  const toast = useToast();
  const router = useRouter();
  const { data, error, loading } = useRepoQuery((r) => r.listAdventures());
  const memQ = useRepoQuery((r) => r.listMemories());
  const memoryIds = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of memQ.data ?? [])
      if (m.adventureId && !map[m.adventureId]) map[m.adventureId] = m.id;
    return map;
  }, [memQ.data]);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [list, setList] = useState<AdventureList | "all">("all");
  const [category, setCategory] = useState<AdventureCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState<Editor>(null);
  const [deleting, setDeleting] = useState<Adventure | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const all = useMemo(() => data ?? [], [data]);

  const inList = useMemo(
    () => (list === "all" ? all : all.filter((a) => a.list === list)),
    [all, list],
  );

  const listCounts = useMemo(() => {
    const c: Record<AdventureList | "all", number> = {
      all: all.length,
      date: 0,
      watch: 0,
      place: 0,
    };
    for (const a of all) c[a.list] += 1;
    return c;
  }, [all]);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = {
      all: inList.length,
      wishlist: 0,
      planned: 0,
      completed: 0,
    };
    for (const a of inList) c[a.status] += 1;
    return c;
  }, [inList]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortAdventures(
      inList.filter(
        (a) =>
          (status === "all" || a.status === status) &&
          (category === "all" || a.category === category) &&
          (!q ||
            [a.title, a.description, a.location, a.notes].some((t) => t.toLowerCase().includes(q))),
      ),
    );
  }, [inList, status, category, query]);

  const unusedSuggestions = IDEAS.filter(
    (s) =>
      (list === "all" || s.list === list) &&
      !all.some((a) => a.title.toLowerCase() === s.title.toLowerCase()),
  );

  const switchList = (next: AdventureList | "all") => {
    setList(next);
    // A category that this list doesn't offer would hide everything.
    if (category !== "all" && !categoriesIn(next).some((c) => c.key === category))
      setCategory("all");
  };

  const openNew = (preset: Partial<AdventureInput> = {}) =>
    setEditor({
      mode: "new",
      initial: { ...emptyAdventureInput(list === "all" ? "date" : list), ...preset },
      completed: false,
    });

  const openEdit = (a: Adventure, preset: Partial<AdventureInput> = {}) => {
    setEditor({
      mode: "edit",
      id: a.id,
      initial: { ...adventureToInput(a), ...preset },
      completed: a.status === "completed",
    });
  };

  async function save(input: AdventureInput) {
    if (!editor) return;
    if (editor.mode === "new") {
      const created = await repo.createAdventure(input);
      toast({
        title: `Added “${created.title}”`,
        body: created.status === "planned" ? "It's on the plan." : "It's on the wishlist.",
      });
    } else if (editor.id) {
      const updated = await repo.updateAdventure(editor.id, input);
      toast({ title: `Saved “${updated.title}”` });
    }
    setEditor(null);
  }

  async function complete(a: Adventure) {
    setBusyId(a.id);
    try {
      await repo.completeAdventure(a.id, todayISO());
      toast({
        title: `“${a.title}” is done`,
        body: "Want to keep a memory of it? A photo makes it grow bigger in the terrarium.",
        icon: <Shrimp mood="happy" className="h-7 w-11 shrink-0" />,
        action: { label: "Keep a memory", onClick: () => router.push(`/memories?from=${a.id}`) },
      });
    } catch {
      toast({
        title: "Couldn't mark that done",
        body: "It may have been removed. Try refreshing.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    const target = deleting;
    setDeleting(null);
    try {
      await repo.deleteAdventure(target.id);
      toast({ title: `Removed “${target.title}”` });
    } catch {
      toast({ title: "Couldn't remove that", body: "It may already be gone." });
    }
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-medium md:text-5xl">Adventures</h1>
          <p className="font-hand text-fern mt-1 text-2xl">Things to look forward to, together.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/calendar" className={btnGhost}>
            Calendar
          </Link>
          <button type="button" className={btnPrimary} onClick={() => openNew()}>
            Add an adventure
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-3">
        <div role="group" aria-label="Filter by list" className="flex flex-wrap gap-2">
          {(
            [{ key: "all", label: "All lists" }, ...LISTS] as {
              key: AdventureList | "all";
              label: string;
            }[]
          ).map((l) => (
            <button
              key={l.key}
              type="button"
              aria-pressed={list === l.key}
              onClick={() => switchList(l.key)}
              className={`rounded-full border px-4 py-1.5 text-sm transition ${list === l.key ? "border-bark bg-bark text-ivory" : "border-bark/30 hover:bg-water/50"}`}
            >
              {l.label} <span className="opacity-70">{listCounts[l.key]}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {(
            [{ key: "all", label: "All" }, ...STATUSES] as { key: StatusFilter; label: string }[]
          ).map((s) => (
            <button
              key={s.key}
              type="button"
              aria-pressed={status === s.key}
              onClick={() => setStatus(s.key)}
              className={`rounded-full border px-4 py-1.5 text-sm transition ${status === s.key ? "border-forest bg-forest text-ivory" : "border-forest/20 hover:bg-water/50"}`}
            >
              {s.label} <span className="opacity-70">{counts[s.key]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="sr-only" htmlFor="adv-search">
            Search adventures
          </label>
          <input
            id="adv-search"
            type="search"
            className={`${inputCls} max-w-xs`}
            placeholder="Search…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="sr-only" htmlFor="adv-category">
            Filter by category
          </label>
          <select
            id="adv-category"
            className={`${inputCls} max-w-[12rem]`}
            value={category}
            onChange={(e) => setCategory(e.target.value as AdventureCategory | "all")}
          >
            <option value="all">All categories</option>
            {categoriesIn(list).map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="border-terracotta/40 bg-terracotta/15 rounded-2xl border p-4 text-sm"
        >
          We couldn&apos;t load your adventures. Try refreshing the page.
        </p>
      )}

      {loading && (
        <p className="text-forest/70" role="status">
          Gathering your adventures…
        </p>
      )}

      {!loading && !error && visible.length === 0 && (
        <div
          className="flex flex-col items-center gap-3 py-10 text-center"
          data-testid="empty-state"
        >
          <Shrimp mood="curious" className="animate-drift h-16 w-24" />
          <p className="text-forest/80 max-w-sm">
            {list !== "all" && inList.length === 0
              ? `Nothing in ${listLabel(list).toLowerCase()} yet. Add the first one whenever you like.`
              : all.length > 0 && (query || category !== "all" || list !== "all")
                ? "Nothing matches that. Try clearing the search or filters."
                : EMPTY_COPY[status]}
          </p>
        </div>
      )}

      {!loading &&
        visible.length > 0 &&
        (status === "completed" ? (
          <Timeline items={visible} memoryIds={memoryIds} />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {visible.map((a) => (
              <li key={a.id} className="flex">
                <div className="flex-1 [&>article]:h-full">
                  <AdventureCard
                    adventure={a}
                    busy={busyId === a.id}
                    memoryId={memoryIds[a.id]}
                    onComplete={complete}
                    onPlan={(x) => openEdit(x, { status: "planned" })}
                    onEdit={(x) => openEdit(x)}
                    onDelete={setDeleting}
                  />
                </div>
              </li>
            ))}
          </ul>
        ))}

      {unusedSuggestions.length > 0 && (
        <section
          aria-labelledby="quest-ideas"
          className="bg-sage/25 rounded-[1.5rem] border border-white/50 p-5"
        >
          <h2 id="quest-ideas" className="text-lg">
            Little ideas
          </h2>
          <p className="text-forest/70 mt-1 text-sm">Gentle things to try together.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {unusedSuggestions.map((s) => (
              <li key={s.title}>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => openNew({ title: s.title, category: s.category, list: s.list })}
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isLocal(repo) && (
        <footer className="border-forest/10 text-forest/70 flex flex-wrap items-center gap-3 border-t pt-4 text-sm">
          <span>For now, everything is saved on this device only.</span>
          {confirmReset ? (
            <>
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  repo.clearAll();
                  setConfirmReset(false);
                  toast({ title: "Cleared everything on this device" });
                }}
              >
                Yes, clear everything
              </button>
              <button type="button" className="underline" onClick={() => setConfirmReset(false)}>
                Keep everything
              </button>
            </>
          ) : (
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => setConfirmReset(true)}
            >
              Clear all data on this device
            </button>
          )}
        </footer>
      )}

      {editor && (
        <Modal
          title={editor.mode === "new" ? "Add an adventure" : "Edit adventure"}
          onClose={() => setEditor(null)}
        >
          <AdventureForm
            initial={editor.initial}
            isCompleted={editor.completed}
            submitLabel={editor.mode === "new" ? "Add it" : "Save changes"}
            onSubmit={save}
            onCancel={() => setEditor(null)}
          />
        </Modal>
      )}

      {deleting && (
        <Modal title="Remove this adventure?" onClose={() => setDeleting(null)}>
          <p className="text-forest/80 text-sm">
            “{deleting.title}” will be removed. Memories you kept from it stay in your scrapbook.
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
    </div>
  );
}
