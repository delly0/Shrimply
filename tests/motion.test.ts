import { describe, expect, it } from "vitest";
import { motionFor } from "@/components/world/motion";
import type { Decoration, SketchKind } from "@/lib/data/types";

const deco = (kind: SketchKind | null, over: Partial<Decoration> = {}): Decoration => ({
  id: "keep_m1",
  kind: "fern",
  name: "Drawn",
  x: 50,
  layer: "mid",
  size: "small",
  memoryId: "m1",
  ...(kind
    ? { sketch: { kind, strokes: [{ color: "#344c3c", width: 4, points: [[1, 1]] }] } }
    : {}),
  ...over,
});

describe("motionFor", () => {
  it("keeps items and presets still", () => {
    expect(motionFor(deco("item"), 1)).toBeNull();
    expect(motionFor(deco(null), 1)).toBeNull();
  });

  it("sways plants quickly and wanders animals slowly", () => {
    const plant = motionFor(deco("plant"), 1)!;
    const animal = motionFor(deco("animal"), 1)!;
    expect(plant.kind).toBe("plant");
    expect(plant.duration).toBeGreaterThanOrEqual(5);
    expect(plant.duration).toBeLessThanOrEqual(8);
    expect(animal.kind).toBe("animal");
    expect(animal.duration).toBeGreaterThanOrEqual(20);
    expect(animal.duration).toBeLessThanOrEqual(32);
  });

  it("starts each one at a different point in its cycle, always already under way", () => {
    const a = motionFor(deco("animal", { id: "keep_a" }), 1)!;
    const b = motionFor(deco("animal", { id: "keep_b" }), 1)!;
    expect(a.delay).toBeLessThanOrEqual(0);
    expect(b.delay).toBeLessThanOrEqual(0);
    expect(a.delay).not.toBe(b.delay);
    expect(Math.abs(a.delay)).toBeLessThan(a.duration);
  });

  it("is the same every time for the same drawing", () => {
    expect(motionFor(deco("animal"), 1.5)).toEqual(motionFor(deco("animal"), 1.5));
  });

  it("never lets an animal past the glass, whatever its place", () => {
    for (const x of [4, 10, 50, 90, 96]) {
      const m = motionFor(deco("animal", { x }), 1)!;
      // it only roams where there is room: never beyond 60 units from the glass
      if (m.left > 0) expect(x * 10 - m.left).toBeGreaterThanOrEqual(60 - 1);
      if (m.right > 0) expect(x * 10 + m.right).toBeLessThanOrEqual(940 + 1);
      if (x <= 6) expect(m.left).toBe(0);
      if (x >= 94) expect(m.right).toBe(0);
      expect(m.left).toBeLessThanOrEqual(90);
      expect(m.right).toBeLessThanOrEqual(90);
    }
  });

  it("has less room to wander toward the near wall", () => {
    const m = motionFor(deco("animal", { x: 6 }), 1)!;
    expect(m.left).toBe(0);
    expect(m.right).toBe(90);
  });

  it("measures the range in the drawing's own units, so scale doesn't change how far it goes", () => {
    const small = motionFor(deco("animal"), 1)!;
    const big = motionFor(deco("animal"), 2)!;
    expect(big.left * 2).toBeCloseTo(small.left, -1);
  });
});
