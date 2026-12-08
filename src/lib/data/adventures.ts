import { ValidationError } from "./errors";
import type {
  Adventure,
  AdventureCategory,
  AdventureInput,
  AdventureList,
  AdventureStatus,
} from "./types";

export const LISTS: { key: AdventureList; label: string; short: string; blurb: string }[] = [
  { key: "date", label: "Date ideas", short: "Dates", blurb: "Things to do together" },
  { key: "watch", label: "Watch together", short: "Watch", blurb: "Films and series for the sofa" },
  { key: "place", label: "Places", short: "Places", blurb: "Somewhere to go" },
];

/** Every category, for labels. Which ones a list offers is in CATEGORIES_BY_LIST. */
export const CATEGORIES: { key: AdventureCategory; label: string }[] = [
  { key: "food", label: "Food & drink" },
  { key: "outdoors", label: "Outdoors" },
  { key: "day-trip", label: "Day trips" },
  { key: "creative", label: "Creative" },
  { key: "home", label: "At home" },
  { key: "culture", label: "Culture" },
  { key: "film", label: "Film" },
  { key: "series", label: "Series" },
  { key: "documentary", label: "Documentary" },
  { key: "anime", label: "Anime" },
  { key: "other", label: "Other" },
];

export const CATEGORIES_BY_LIST: Record<AdventureList, AdventureCategory[]> = {
  date: ["food", "outdoors", "day-trip", "creative", "home", "other"],
  watch: ["film", "series", "documentary", "anime", "other"],
  place: ["food", "outdoors", "day-trip", "culture", "other"],
};

export const categoriesFor = (list: AdventureList) =>
  CATEGORIES.filter((c) => CATEGORIES_BY_LIST[list].includes(c.key));

/** The categories to offer when looking at one list, or at all of them. */
export const categoriesIn = (list: AdventureList | "all") =>
  list === "all" ? CATEGORIES : categoriesFor(list);

export const STATUSES: { key: AdventureStatus; label: string }[] = [
  { key: "wishlist", label: "Wishlist" },
  { key: "planned", label: "Planned" },
  { key: "completed", label: "Completed" },
];

/** Gentle ideas that prefill the form. */
export const IDEAS: { title: string; category: AdventureCategory; list: AdventureList }[] = [
  { title: "Have a picnic", category: "outdoors", list: "date" },
  { title: "Make a terrarium together", category: "creative", list: "date" },
  { title: "Cook something completely new", category: "home", list: "date" },
  { title: "Have a board game night", category: "home", list: "date" },
  { title: "A film neither of us has seen", category: "film", list: "watch" },
  { title: "Start a series together", category: "series", list: "watch" },
  { title: "A documentary about something odd", category: "documentary", list: "watch" },
  { title: "Find a new favourite coffee shop", category: "food", list: "place" },
  { title: "Visit somewhere neither of us has been", category: "day-trip", list: "place" },
];

export const categoryLabel = (key: AdventureCategory) =>
  CATEGORIES.find((c) => c.key === key)?.label ?? "Other";

export const listLabel = (key: AdventureList) =>
  LISTS.find((l) => l.key === key)?.label ?? "Date ideas";

export function emptyAdventureInput(list: AdventureList = "date"): AdventureInput {
  return {
    title: "",
    list,
    description: "",
    category: "other",
    status: "wishlist",
    location: "",
    link: "",
    proposedDate: null,
    notes: "",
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
  if (!LISTS.some((l) => l.key === value.list)) errors.list = "Pick a list";
  else if (!CATEGORIES.some((c) => c.key === value.category)) errors.category = "Pick a category";
  else if (!CATEGORIES_BY_LIST[value.list].includes(value.category))
    errors.category = `That doesn't fit in ${listLabel(value.list)}`;
  if (!STATUSES.some((s) => s.key === value.status)) errors.status = "Pick a status";
  if (value.proposedDate && !isValidDay(value.proposedDate))
    errors.proposedDate = "That date doesn't look right";

  if (Object.keys(errors).length) throw new ValidationError(errors);
  return value;
}

export type StoredAdventure = Adventure;

/** The editable fields of an adventure (drops id and timestamps). */
export function adventureToInput(a: AdventureInput): AdventureInput {
  return {
    title: a.title,
    list: a.list ?? "date",
    description: a.description,
    category: a.category,
    status: a.status,
    location: a.location,
    link: a.link,
    proposedDate: a.proposedDate,
    notes: a.notes,
  };
}
