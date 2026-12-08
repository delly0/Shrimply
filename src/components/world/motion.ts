import type { Decoration } from "@/lib/data/types";

export interface Motion {
  kind: "animal" | "plant";
  /** Seconds for one full cycle. */
  duration: number;
  /** Negative, so every drawing starts somewhere different in its cycle. */
  delay: number;
  /** How far an animal may wander left and right, in the drawing's own units. */
  left: number;
  right: number;
}

const hash = (s: string) => {
  let h = 7;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  return h;
};

const SCENE = 1000;
const EDGE = 60; // an animal stops this far from the glass
const MAX_WANDER = 90;

/**
 * How a hand-drawn keepsake moves: items stay put, plants sway gently, and animals wander
 * back and forth, never past the glass. `scale` is how much the drawing is enlarged in the scene.
 */
export function motionFor(d: Decoration, scale: number): Motion | null {
  if (!d.sketch || d.sketch.kind === "item") return null;
  const h = hash(d.id);
  const duration = d.sketch.kind === "plant" ? 5 + (h % 30) / 10 : 20 + (h % 120) / 10;
  const delay = -((h * 7) % Math.round(duration * 10)) / 10;
  const room = (n: number) => Math.round(Math.max(0, Math.min(MAX_WANDER, n)) / scale);
  const at = d.x * 10;
  return {
    kind: d.sketch.kind,
    duration,
    delay,
    left: room(at - EDGE),
    right: room(SCENE - EDGE - at),
  };
}
