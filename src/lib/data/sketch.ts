import { ValidationError } from "./errors";
import type { Sketch, SketchKind, SketchStroke } from "./types";

export const SKETCH_KINDS: { kind: SketchKind; label: string; hint: string }[] = [
  { kind: "item", label: "Item", hint: "Sits still" },
  { kind: "animal", label: "Animal", hint: "Moves around" },
  { kind: "plant", label: "Plant", hint: "Sways gently" },
];

/** Drawing colours: soft, and at home in the tank. */
export const SKETCH_COLORS: { value: string; label: string }[] = [
  { value: "#344c3c", label: "Forest" },
  { value: "#7c9779", label: "Fern" },
  { value: "#b88d77", label: "Clay" },
  { value: "#c47a5f", label: "Coral" },
  { value: "#e4a0b4", label: "Rose" },
  { value: "#f0c97a", label: "Sun" },
  { value: "#8fb4d0", label: "Water" },
  { value: "#8369b0", label: "Lilac" },
  { value: "#f3f0e4", label: "Ivory" },
  { value: "#6b5645", label: "Bark" },
];

export const SKETCH_WIDTHS = [
  { value: 2, label: "Fine" },
  { value: 4, label: "Medium" },
  { value: 7, label: "Bold" },
];

export const MAX_STROKES = 40;
export const MAX_POINTS = 250;
export const MAX_TOTAL_POINTS = 2500;
/** The sketch is drawn on a square this many units wide. */
export const SKETCH_SIZE = 100;

const KINDS = SKETCH_KINDS.map((k) => k.kind);
const COLORS = SKETCH_COLORS.map((c) => c.value);
const round = (n: number) => Math.round(n * 10) / 10;

/** Checks and tidies a sketch. Throws ValidationError. Null stays null. */
export function validateSketch(raw: Sketch | null | undefined): Sketch | null {
  if (raw == null) return null;
  const bad = (msg: string) => {
    throw new ValidationError({ sketch: msg });
  };
  if (!KINDS.includes(raw.kind)) bad("Choose item, animal or plant");
  if (!Array.isArray(raw.strokes) || raw.strokes.length === 0) bad("Draw something first");
  if (raw.strokes.length > MAX_STROKES) bad(`Keep it to ${MAX_STROKES} strokes`);
  if (raw.strokes.reduce((n, s) => n + (s.points?.length ?? 0), 0) > MAX_TOTAL_POINTS)
    bad("That drawing is too detailed");
  const strokes: SketchStroke[] = raw.strokes.map((s) => {
    if (!COLORS.includes(s.color)) bad("That colour isn't in the box");
    if (typeof s.width !== "number" || !(s.width >= 1 && s.width <= 10))
      bad("That brush is too big");
    if (!Array.isArray(s.points) || s.points.length === 0 || s.points.length > MAX_POINTS)
      bad("That line is too long");
    const points = s.points.map((p) => {
      const [x, y] = Array.isArray(p) ? p : [NaN, NaN];
      if (
        ![x, y].every(
          (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= SKETCH_SIZE,
        )
      )
        bad("Keep the drawing inside the box");
      return [round(x), round(y)] as [number, number];
    });
    return { color: s.color, width: s.width, points };
  });
  return { kind: raw.kind, strokes };
}

/** Thins a hand-drawn line: drops points that barely move, keeps the ends. */
export function simplifyPoints(points: [number, number][], min = 0.8): [number, number][] {
  if (points.length <= 2) return points;
  const out: [number, number][] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [lx, ly] = out[out.length - 1];
    if (Math.hypot(points[i][0] - lx, points[i][1] - ly) >= min) out.push(points[i]);
  }
  out.push(points[points.length - 1]);
  return out.slice(0, MAX_POINTS);
}

/** An SVG path for one stroke. A single point becomes a dot. */
export function strokePath(points: [number, number][]): string {
  if (points.length === 1) {
    const [x, y] = points[0];
    return `M${x} ${y}l0.01 0`;
  }
  return points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
}
