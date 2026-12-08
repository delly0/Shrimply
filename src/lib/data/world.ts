import type { ArtKey, Decoration, DecorationKind, Memory, Placement, WorldProgress } from "./types";

/** Every object a memory can become in the terrarium. */
export const KEEPSAKES: { kind: DecorationKind; label: string }[] = [
  { kind: "fern", label: "Fern" },
  { kind: "moss", label: "Moss tuft" },
  { kind: "stone", label: "River stone" },
  { kind: "driftwood", label: "Driftwood" },
  { kind: "waterplant", label: "Ribbon grass" },
  { kind: "mushroom", label: "Mushrooms" },
  { kind: "pebbles", label: "Pebbles" },
  { kind: "lantern", label: "Lantern" },
];

export const KEEPSAKE_KINDS = KEEPSAKES.map((k) => k.kind);

const FROM_ART: Record<ArtKey, DecorationKind> = {
  fern: "fern",
  shell: "pebbles",
  mug: "mushroom",
  moon: "lantern",
  jar: "waterplant",
  leaf: "moss",
  pot: "stone",
  sun: "driftwood",
};

/** The object a memory becomes unless the person picked one. Stable for a given memory. */
export function keepsakeFor(m: Pick<Memory, "id" | "art" | "keepsake">): DecorationKind {
  if (m.keepsake) return m.keepsake;
  if (m.art) return FROM_ART[m.art];
  let sum = 0;
  for (const ch of m.id) sum += ch.charCodeAt(0);
  return KEEPSAKE_KINDS[sum % KEEPSAKE_KINDS.length];
}

/** Keeps a position inside the tank and whole-numbered. */
export function clampPlacement(p: Placement): Placement {
  const fix = (n: number, lo: number, hi: number) =>
    Math.round(Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : 50)));
  return { x: fix(p.x, 4, 96), y: fix(p.y, 0, 100) };
}

/** Items placed toward the front sit over the substrate lip; the rest stay behind. */
export const layerForDepth = (y: number): Decoration["layer"] =>
  y >= 66 ? "front" : y >= 33 ? "mid" : "back";

const LAYERS = ["mid", "front", "back"] as const;

/**
 * The world's decorations: a few that are always there, plus one keepsake per memory.
 * Placement comes from the order memories were kept (a golden-ratio spread), so existing
 * keepsakes never move when a new one is added.
 */
export function buildDecorations(base: Decoration[], memories: Memory[]): Decoration[] {
  const ordered = [...memories].sort((a, b) =>
    a.createdAt !== b.createdAt ? (a.createdAt < b.createdAt ? -1 : 1) : a.id < b.id ? -1 : 1,
  );
  const kept: Decoration[] = ordered.map((m, i) => {
    const common = {
      id: `keep_${m.id}`,
      kind: keepsakeFor(m),
      name: m.title,
      size: (m.photos.length > 0 ? "large" : "small") as Decoration["size"],
      memoryId: m.id,
      ...(m.sketch ? { sketch: m.sketch } : {}),
    };
    if (m.placement) {
      const p = clampPlacement(m.placement);
      return { ...common, x: p.x, y: p.y, layer: layerForDepth(p.y) };
    }
    return {
      ...common,
      x: Math.round(8 + ((i * 0.618034) % 1) * 84),
      layer: LAYERS[i % LAYERS.length],
    };
  });
  return [...base, ...kept];
}

export function progressFor(memories: Memory[]): WorldProgress {
  const withPhotos = memories.filter((m) => m.photos.length > 0).length;
  return { memories: memories.length, withPhotos, withoutPhotos: memories.length - withPhotos };
}
