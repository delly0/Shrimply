import { ValidationError } from "./errors";
import type {
  Adventure,
  AdventureCategory,
  AdventureInput,
  AdventureStatus,
  QuestLevel,
} from "./types";

export const CATEGORIES: { key: AdventureCategory; label: string }[] = [
  { key: "food", label: "Food & drink" },
  { key: "outdoors", label: "Outdoors" },
  { key: "day-trip", label: "Day trips" },
  { key: "creative", label: "Creative" },
  { key: "home", label: "At home" },
  { key: "other", label: "Other" },
];

export const STATUSES: { key: AdventureStatus; label: string }[] = [
  { key: "wishlist", label: "Wishlist" },
  { key: "planned", label: "Planned" },
  { key: "completed", label: "Completed" },
];

/** Quest tags earn extra XP. Plain adventures earn a small, steady amount. */
export const BASE_XP = 10;
export const QUEST_LEVELS: { key: QuestLevel; label: string; xp: number; hint: string }[] = [
  { key: "cosy", label: "Cosy", xp: 20, hint: "Easy and low-key" },
  { key: "curious", label: "Curious", xp: 40, hint: "A little out of the ordinary" },
  { key: "bold", label: "Bold", xp: 60, hint: "Something new for both of you" },
];

/** Gentle ideas that prefill the form as a quest. */
export const QUEST_SUGGESTIONS: {
  title: string;
  category: AdventureCategory;
  questLevel: QuestLevel;
}[] = [
  { title: "Have a picnic", category: "outdoors", questLevel: "cosy" },
  { title: "Make a terrarium together", category: "creative", questLevel: "curious" },
  { title: "Cook something completely new", category: "home", questLevel: "bold" },
  { title: "Find a new favourite coffee shop", category: "food", questLevel: "cosy" },
  { title: "Visit somewhere neither of us has been", category: "day-trip", questLevel: "bold" },
  { title: "Have a board game night", category: "home", questLevel: "cosy" },
];

export function xpFor(input: Pick<AdventureInput, "questLevel">): number {
  const level = QUEST_LEVELS.find((q) => q.key === input.questLevel);
  return level ? level.xp : BASE_XP;
}

export const categoryLabel = (key: AdventureCategory) =>
  CATEGORIES.find((c) => c.key === key)?.label ?? "Other";

export function emptyAdventureInput(): AdventureInput {
  return {
    title: "",
    description: "",
    category: "other",
    status: "wishlist",
    location: "",
    link: "",
    proposedDate: null,
    notes: "",
    questLevel: null,
  };
}

const LIMITS = { title: 80, description: 500, location: 80, notes: 1000, link: 300 } as const;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDay(value: string): boolean {
  if (!ISO_DAY.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** Trims and checks a full adventure input. Throws ValidationError with per-field messages. */
export function validateAdventureInput(input: AdventureInput): AdventureInput {
  const errors: Record<string, string> = {};
  const value: AdventureInput = {
    ...input,
    title: input.title.trim(),
    description: input.description.trim(),
    location: input.location.trim(),
    link: input.link.trim(),
    notes: input.notes.trim(),
  };

  if (!value.title) errors.title = "Give it a name";
  else if (value.title.length > LIMITS.title)
    errors.title = `Keep the name under ${LIMITS.title} characters`;
  if (value.description.length > LIMITS.description)
    errors.description = `Keep it under ${LIMITS.description} characters`;
  if (value.location.length > LIMITS.location)
    errors.location = `Keep it under ${LIMITS.location} characters`;
  if (value.notes.length > LIMITS.notes) errors.notes = `Keep it under ${LIMITS.notes} characters`;
  if (value.link && (value.link.length > LIMITS.link || !isHttpUrl(value.link)))
    errors.link = "Use a full link starting with http:// or https://";
  if (!CATEGORIES.some((c) => c.key === value.category)) errors.category = "Pick a category";
  if (!STATUSES.some((s) => s.key === value.status)) errors.status = "Pick a status";
  if (value.proposedDate && !isValidDay(value.proposedDate))
    errors.proposedDate = "That date doesn't look right";
  if (value.questLevel && !QUEST_LEVELS.some((q) => q.key === value.questLevel))
    errors.questLevel = "Pick a quest level";

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return value;
}

export type StoredAdventure = Omit<Adventure, "xp">;

export function withXp(a: StoredAdventure): Adventure {
  return { ...a, xp: xpFor(a) };
}

/** The editable fields of an adventure (drops id, timestamps and derived XP). */
export function adventureToInput(a: AdventureInput): AdventureInput {
  return {
    title: a.title,
    description: a.description,
    category: a.category,
    status: a.status,
    location: a.location,
    link: a.link,
    proposedDate: a.proposedDate,
    notes: a.notes,
    questLevel: a.questLevel,
  };
}
