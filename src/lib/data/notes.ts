import { ValidationError } from "./errors";
import type { Note, NoteInput, SectionSummary } from "./types";

export const NOTE_MAX = 500;

export const emptyNoteInput = (): NoteInput => ({ body: "" });

export function validateNoteInput(input: NoteInput): NoteInput {
  const body = input.body.trim();
  if (!body) throw new ValidationError({ body: "Write a few words first" });
  if (body.length > NOTE_MAX)
    throw new ValidationError({ body: `Keep it under ${NOTE_MAX} characters` });
  return { body };
}

/** A note from your partner stays folded until you open it. Your own are always open. */
export const isSealed = (n: Pick<Note, "mine" | "openedAt">) => !n.mine && !n.openedAt;

/** Deliberately says nothing about unread notes. */
export function notesSummary(count: number): SectionSummary {
  return {
    key: "notes",
    count,
    blurb:
      count === 0
        ? "No notes yet. Tuck one away when you like"
        : `${count} ${count === 1 ? "note" : "notes"} tucked away`,
  };
}
