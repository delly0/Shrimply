import { ValidationError } from "./errors";
import type { ShrimpColor, Terrarium } from "./types";

export const MAX_TANK_NAME = 40;

/**
 * The very first tank exists before anything is saved, including while the page is
 * prerendered, so its start can't be "now". It is stamped with the real time the first
 * time anything on this device changes.
 */
export const UNSTARTED = "1970-01-01T00:00:00.000Z";

/** The colours a shrimp can be. The first is the default for both of you. */
export const SHRIMP_COLORS: {
  key: ShrimpColor;
  label: string;
  light: string;
  mid: string;
  dark: string;
}[] = [
  { key: "coral", label: "Coral", light: "#f0b9a0", mid: "#e2a58c", dark: "#c47a5f" },
  { key: "amber", label: "Amber", light: "#f3d79a", mid: "#e8c27a", dark: "#b98a3e" },
  { key: "rose", label: "Rose", light: "#f1bccb", mid: "#e4a0b4", dark: "#b8617d" },
  { key: "sky", label: "Sky", light: "#b9d6ea", mid: "#9cc2de", dark: "#5f8fb0" },
  { key: "mint", label: "Mint", light: "#bfe0cc", mid: "#a2cfb4", dark: "#5f9a78" },
  { key: "lilac", label: "Lilac", light: "#d3c5e8", mid: "#bfaede", dark: "#8369b0" },
  { key: "slate", label: "Slate", light: "#c4cbcf", mid: "#a9b3b9", dark: "#697781" },
];

export const SHRIMP_COLOR_KEYS = SHRIMP_COLORS.map((c) => c.key);
export const DEFAULT_SHRIMP: ShrimpColor = "coral";

export const isShrimpColor = (v: unknown): v is ShrimpColor =>
  typeof v === "string" && (SHRIMP_COLOR_KEYS as string[]).includes(v);

export const shrimpPalette = (key: ShrimpColor) =>
  SHRIMP_COLORS.find((c) => c.key === key) ?? SHRIMP_COLORS[0];

export function validateShrimpColor(v: unknown): ShrimpColor {
  if (!isShrimpColor(v)) throw new ValidationError({ color: "Pick one of the shrimp colours" });
  return v;
}

/** A tank's name, trimmed. Empty means "no name": it is shown by its dates instead. */
export function validateTankName(raw: string | undefined | null): string | null {
  const name = (raw ?? "").trim();
  if (!name) return null;
  if (name.length > MAX_TANK_NAME)
    throw new ValidationError({ name: `Keep it under ${MAX_TANK_NAME} characters` });
  return name;
}

const month = (iso: string) =>
  new Date(iso).toLocaleDateString("en-AU", { month: "short", year: "numeric", timeZone: "UTC" });

/** "Winter 2026", or the dates it ran when it has no name. */
export function terrariumLabel(t: Pick<Terrarium, "name" | "startedAt" | "closedAt">): string {
  if (t.name) return t.name;
  if (t.startedAt === UNSTARTED) return "Our first terrarium";
  const from = month(t.startedAt);
  if (!t.closedAt) return `Since ${from}`;
  const to = month(t.closedAt);
  return from === to ? from : `${from} to ${to}`;
}
