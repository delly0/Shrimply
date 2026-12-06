import { describe, expect, it } from "vitest";
import { progressFromXp } from "@/lib/data/progress";

describe("progressFromXp", () => {
  it.each([
    [0, 1, 0, 100],
    [99, 1, 99, 100],
    [100, 2, 0, 200],
    [299, 2, 199, 200],
    [300, 3, 0, 300],
    [190, 2, 90, 200],
  ])("%i total XP -> level %i (%i of %i)", (total, level, xp, need) => {
    expect(progressFromXp(total)).toEqual({ level, xp, xpForNextLevel: need, totalXp: total });
  });

  it("never goes negative or fractional", () => {
    expect(progressFromXp(-50).level).toBe(1);
    expect(progressFromXp(-50).totalXp).toBe(0);
    expect(progressFromXp(10.9).totalXp).toBe(10);
  });
});
