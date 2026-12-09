"use client";

import { useState } from "react";
import { useRepoQuery, useRepository } from "@/lib/data/client";
import { NOTE_MAX, isSealed } from "@/lib/data/notes";
import { ValidationError } from "@/lib/data/errors";
import type { Note } from "@/lib/data/types";
import { formatDay } from "@/lib/format";
import { Glass } from "@/components/ui/Glass";
import { useToast } from "@/components/ui/Toast";
import { SectionIcon } from "@/components/ui/SectionIcon";
import { btnPrimary, btnQuiet, inputCls } from "@/components/ui/styles";

export function NotesView() {
  const repo = useRepository();
  const toast = useToast();
  const notesQ = useRepoQuery((r) => r.listNotes());
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [opened, setOpened] = useState<Set<string>>(new Set());

  const notes = notesQ.data ?? [];

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await repo.createNote({ body });
      setBody("");
      toast({ title: "Tucked away", body: "It'll be there whenever they look." });
    } catch (err) {
      setError(
        err instanceof ValidationError
          ? (err.errors.body ?? "Check the note")
          : "Couldn't save that. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function open(n: Note) {
    setOpened((s) => new Set(s).add(n.id));
    try {
      await repo.openNote(n.id);
    } catch {
      toast({ title: "Couldn't open that one", body: "Try again in a moment." });
      setOpened((s) => {
        const next = new Set(s);
        next.delete(n.id);
        return next;
      });
    }
  }

  async function remove(n: Note) {
    try {
      await repo.deleteNote(n.id);
    } catch {
      toast({ title: "Couldn't take that back", body: "Try again in a moment." });
    }
    setConfirming(null);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="flex items-center gap-3 text-4xl font-medium">
          <SectionIcon name="notes" className="text-fern h-8 w-8" />
          Little Notes
        </h1>
        <p className="text-forest/80">Messages tucked away for each other.</p>
      </header>

      <Glass as="section">
        <form onSubmit={send} noValidate className="flex flex-col gap-3">
          <label htmlFor="note-body" className="text-sm font-medium">
            Leave a note
          </label>
          <textarea
            id="note-body"
            rows={3}
            className={`${inputCls} resize-y`}
            placeholder="Something small, for whenever they next look"
            value={body}
            maxLength={NOTE_MAX + 50}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-forest/60 text-xs">
              {body.trim().length}/{NOTE_MAX}
            </span>
            <button type="submit" className={btnPrimary} disabled={busy}>
              {busy ? "Tucking…" : "Tuck it away"}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-bark text-sm font-medium">
              {error}
            </p>
          )}
        </form>
      </Glass>

      {notesQ.error ? (
        <p role="alert" className="text-bark">
          Couldn&apos;t load the notes. Try refreshing.
        </p>
      ) : notesQ.loading ? (
        <p className="text-forest/60">Looking…</p>
      ) : notes.length === 0 ? (
        <p className="text-forest/70">Nothing here yet. No rush.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((n) => {
            const sealed = isSealed(n) && !opened.has(n.id);
            return (
              <li key={n.id}>
                <Glass as="article" className="flex flex-col gap-2">
                  <p className="text-forest/70 text-xs">
                    {n.mine ? "From you" : `From ${n.authorName}`} · {formatDay(n.createdAt)}
                    {n.mine && n.openedAt && " · opened"}
                  </p>
                  {sealed ? (
                    <button
                      type="button"
                      onClick={() => void open(n)}
                      className="bg-water/40 hover:bg-water/60 flex items-center gap-3 rounded-xl px-4 py-3 text-left transition"
                      aria-label={`Open the note from ${n.authorName}`}
                    >
                      <SectionIcon name="notes" className="text-fern h-6 w-6" />
                      <span className="font-hand text-fern text-xl">A note for you. Open it</span>
                    </button>
                  ) : (
                    <p className="whitespace-pre-wrap">{n.body}</p>
                  )}
                  {n.mine && (
                    <div className="flex justify-end">
                      {confirming === n.id ? (
                        <span className="flex items-center gap-2 text-sm">
                          Take it back?
                          <button type="button" className={btnQuiet} onClick={() => void remove(n)}>
                            Yes, take it back
                          </button>
                          <button
                            type="button"
                            className={btnQuiet}
                            onClick={() => setConfirming(null)}
                          >
                            Keep it
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className={btnQuiet}
                          onClick={() => setConfirming(n.id)}
                        >
                          Take back
                        </button>
                      )}
                    </div>
                  )}
                </Glass>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
