import { describe, expect, it } from "vitest";
import { ValidationError } from "@/lib/data";
import {
  MAX_POINTS,
  MAX_STROKES,
  SKETCH_COLORS,
  simplifyPoints,
  strokePath,
  validateSketch,
} from "@/lib/data/sketch";
import type { Sketch } from "@/lib/data/types";

const stroke = (over = {}) => ({
  color: SKETCH_COLORS[0].value,
  width: 4,
  points: [
    [10, 90],
    [50, 20.04],
  ] as [number, number][],
  ...over,
});
const sketch = (over: Partial<Sketch> = {}): Sketch => ({
  kind: "plant",
  strokes: [stroke()],
  ...over,
});
const reason = (s: unknown) => {
  try {
    validateSketch(s as Sketch);
  } catch (e) {
    return e instanceof ValidationError ? e.errors.sketch : "other";
  }
  return null;
};

describe("validateSketch", () => {
  it("lets nothing through as null", () => {
    expect(validateSketch(null)).toBeNull();
    expect(validateSketch(undefined)).toBeNull();
  });

  it("keeps a good drawing, rounding points to a tenth", () => {
    expect(validateSketch(sketch())?.strokes[0].points).toEqual([
      [10, 90],
      [50, 20],
    ]);
  });

  it("allows a single dot", () => {
    expect(validateSketch(sketch({ strokes: [stroke({ points: [[5, 5]] })] }))).not.toBeNull();
  });

  it.each([
    ["an unknown kind", sketch({ kind: "rock" as never })],
    ["no strokes", sketch({ strokes: [] })],
    [
      "too many strokes",
      sketch({ strokes: Array.from({ length: MAX_STROKES + 1 }, () => stroke()) }),
    ],
    ["a colour outside the box", sketch({ strokes: [stroke({ color: "#123456" })] })],
    ["a huge brush", sketch({ strokes: [stroke({ width: 40 })] })],
    ["an empty line", sketch({ strokes: [stroke({ points: [] })] })],
    [
      "a very long line",
      sketch({
        strokes: [stroke({ points: Array.from({ length: MAX_POINTS + 1 }, () => [1, 1]) })],
      }),
    ],
    ["a point outside the box", sketch({ strokes: [stroke({ points: [[101, 5]] })] })],
    ["a point that isn't a number", sketch({ strokes: [stroke({ points: [[NaN, 5]] })] })],
    [
      "too much detail overall",
      sketch({
        strokes: Array.from({ length: 12 }, () =>
          stroke({ points: Array.from({ length: 250 }, () => [1, 1]) }),
        ),
      }),
    ],
  ])("rejects %s", (_, bad) => {
    expect(reason(bad)).toBeTruthy();
  });
});

describe("drawing helpers", () => {
  it("thins a line but keeps both ends", () => {
    const line: [number, number][] = Array.from({ length: 50 }, (_, i) => [i * 0.1, 50]);
    const thin = simplifyPoints(line);
    expect(thin.length).toBeLessThan(10);
    expect(thin[0]).toEqual(line[0]);
    expect(thin.at(-1)).toEqual(line.at(-1));
  });

  it("leaves tiny lines alone", () => {
    expect(simplifyPoints([[1, 1]])).toEqual([[1, 1]]);
  });

  it("makes a path, and a dot for one point", () => {
    expect(
      strokePath([
        [1, 2],
        [3, 4],
      ]),
    ).toBe("M1 2L3 4");
    expect(strokePath([[5, 6]])).toContain("M5 6");
  });
});
