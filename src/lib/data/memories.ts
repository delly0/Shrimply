import { ValidationError } from "./errors";
import { isValidDay } from "./adventures";
import { validateSketch } from "./sketch";
import { KEEPSAKE_KINDS, clampPlacement } from "./world";
import type { AlbumInput, ArtKey, Memory, MemoryInput, Placement } from "./types";

export const ART_KEYS: ArtKey[] = ["fern", "shell", "mug", "moon", "jar", "leaf", "pot", "sun"];

export const MAX_PHOTOS = 4;
export const MAX_TAGS = 8;
const LIMITS = {
  title: 80,
  caption: 140,
  body: 4000,
  location: 80,
  tag: 24,
  photo: 400_000,
  album: 40,
  albumDescription: 160,
} as const;

export function emptyMemoryInput(date = ""): MemoryInput {
  return {
    title: "",
    caption: "",
    body: "",
    date,
    location: "",
    tags: [],
    albumId: null,
    adventureId: null,
    photos: [],
    art: null,
    keepsake: null,
    sketch: null,
  };
}

/** "#Picnic, river  " -> ["picnic", "river"]. Drops blanks and duplicates. */
export function normalizeTags(raw: string[]): string[] {
  const seen = new Set<string>();
  for (const t of raw) {
    const clean = t.trim().replace(/^#+/, "").trim().toLowerCase().replace(/\s+/g, "-");
    if (clean) seen.add(clean);
  }
  return [...seen];
}

export function parseTagInput(text: string): string[] {
  return normalizeTags(text.split(/[,\n]/));
}

export interface MemoryReferences {
  albumIds: Set<string>;
  /** Completed adventures a memory may be linked to. */
  completedAdventureIds: Set<string>;
}

/** Trims and checks a memory. Throws ValidationError with per-field messages. */
export function validateMemoryInput(input: MemoryInput, refs: MemoryReferences): MemoryInput {
  const errors: Record<string, string> = {};
  const value: MemoryInput = {
    ...input,
    title: input.title.trim(),
    caption: input.caption.trim(),
    body: input.body.trim(),
    location: input.location.trim(),
    tags: normalizeTags(input.tags),
  };

  if (!value.title) errors.title = "Give this memory a name";
  else if (value.title.length > LIMITS.title)
    errors.title = `Keep the name under ${LIMITS.title} characters`;
  if (!value.date) errors.date = "When did it happen?";
  else if (!isValidDay(value.date)) errors.date = "That date doesn't look right";
  if (value.caption.length > LIMITS.caption)
    errors.caption = `Keep it under ${LIMITS.caption} characters`;
  if (value.body.length > LIMITS.body) errors.body = `Keep it under ${LIMITS.body} characters`;
  if (value.location.length > LIMITS.location)
    errors.location = `Keep it under ${LIMITS.location} characters`;
  if (value.tags.length > MAX_TAGS) errors.tags = `Use at most ${MAX_TAGS} tags`;
  else if (value.tags.some((t) => t.length > LIMITS.tag))
    errors.tags = `Keep each tag under ${LIMITS.tag} characters`;
  if (value.photos.length > MAX_PHOTOS) errors.photos = `Add at most ${MAX_PHOTOS} photos`;
  else if (value.photos.some((p) => !p.startsWith("data:image/") || p.length > LIMITS.photo))
    errors.photos = "One of those photos couldn't be used";
  if (value.albumId && !refs.albumIds.has(value.albumId))
    errors.albumId = "That album no longer exists";
  if (value.adventureId && !refs.completedAdventureIds.has(value.adventureId))
    errors.adventureId = "Link it to a completed adventure";
  if (value.art && !ART_KEYS.includes(value.art)) errors.art = "Unknown artwork";
  if (value.keepsake && !KEEPSAKE_KINDS.includes(value.keepsake))
    errors.keepsake = "Unknown keepsake";
  try {
    value.sketch = validateSketch(value.sketch);
  } catch (e) {
    if (!(e instanceof ValidationError)) throw e;
    errors.sketch = e.errors.sketch;
  }

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return value;
}

export function validateAlbumInput(input: AlbumInput, existingNames: string[]): AlbumInput {
  const errors: Record<string, string> = {};
  const value = { name: input.name.trim(), description: input.description.trim() };
  if (!value.name) errors.name = "Give the album a name";
  else if (value.name.length > LIMITS.album)
    errors.name = `Keep it under ${LIMITS.album} characters`;
  else if (existingNames.some((n) => n.toLowerCase() === value.name.toLowerCase()))
    errors.name = "You already have an album with that name";
  if (value.description.length > LIMITS.albumDescription)
    errors.description = `Keep it under ${LIMITS.albumDescription} characters`;
  if (Object.keys(errors).length) throw new ValidationError(errors);
  return value;
}

/** A keepsake's spot: whole numbers 0-100 (across, front to back), or null for automatic. */
export function validatePlacement(p: Placement | null): Placement | null {
  if (p === null) return null;
  const ok = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 100;
  if (!ok(p.x) || !ok(p.y))
    throw new ValidationError({ placement: "That spot is outside the terrarium" });
  return clampPlacement({ x: p.x, y: p.y });
}

/** The editable fields of a stored memory. */
export function memoryToInput(m: Memory): MemoryInput {
  return {
    title: m.title,
    caption: m.caption,
    body: m.body,
    date: m.date,
    location: m.location,
    tags: [...m.tags],
    albumId: m.albumId,
    adventureId: m.adventureId,
    photos: [...m.photos],
    art: m.art,
    keepsake: m.keepsake ?? null,
    sketch: m.sketch ?? null,
  };
}
