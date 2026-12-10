import { ValidationError } from "./errors";
import type { CollectionInput, CollectionItemInput, SectionSummary } from "./types";

export const COLLECTION_NAME_MAX = 40;
export const COLLECTION_DESC_MAX = 140;
export const ITEM_TITLE_MAX = 80;
export const ITEM_NOTE_MAX = 200;

export const emptyCollectionInput = (): CollectionInput => ({ name: "", description: "" });
export const emptyItemInput = (): CollectionItemInput => ({ title: "", note: "", memoryId: null });

export function validateCollectionInput(
  input: CollectionInput,
  existingNames: string[] = [],
): CollectionInput {
  const errors: Record<string, string> = {};
  const value = { name: input.name.trim(), description: input.description.trim() };
  if (!value.name) errors.name = "Give the collection a name";
  else if (value.name.length > COLLECTION_NAME_MAX)
    errors.name = `Keep it under ${COLLECTION_NAME_MAX} characters`;
  else if (existingNames.some((n) => n.toLowerCase() === value.name.toLowerCase()))
    errors.name = "You already have a collection with that name";
  if (value.description.length > COLLECTION_DESC_MAX)
    errors.description = `Keep it under ${COLLECTION_DESC_MAX} characters`;
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return value;
}

export function validateItemInput(
  input: CollectionItemInput,
  memoryIds?: string[],
): CollectionItemInput & { memoryId: string | null } {
  const errors: Record<string, string> = {};
  const value = {
    title: input.title.trim(),
    note: input.note.trim(),
    memoryId: input.memoryId || null,
  };
  if (!value.title) errors.title = "What is it?";
  else if (value.title.length > ITEM_TITLE_MAX)
    errors.title = `Keep it under ${ITEM_TITLE_MAX} characters`;
  if (value.memoryId && memoryIds && !memoryIds.includes(value.memoryId))
    errors.memoryId = "That memory isn't here any more";
  if (value.note.length > ITEM_NOTE_MAX) errors.note = `Keep it under ${ITEM_NOTE_MAX} characters`;
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return value;
}

export function collectionsSummary(collections: number, items: number): SectionSummary {
  return {
    key: "collections",
    count: collections,
    blurb:
      collections === 0
        ? "Nothing collected yet. Start one when you like"
        : `${collections} ${collections === 1 ? "collection" : "collections"}, ${items} ${items === 1 ? "thing" : "things"} gathered`,
  };
}
