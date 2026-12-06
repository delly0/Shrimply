import { describe, expect, it } from "vitest";
import { getRepository } from "@/lib/data";
import { createSampleRepository } from "@/lib/data/sample";

describe("data access", () => {
  it("getRepository returns the sample repository in milestone 1", () => {
    expect(getRepository().mode).toBe("sample");
  });

  it("returns a world whose progress numbers are consistent", async () => {
    const world = await createSampleRepository().getWorld();
    const unlocked = world.decorations.filter((d) => d.unlocked).length;
    expect(world.progress.decorationsUnlocked).toBe(unlocked);
    expect(world.progress.decorationsTotal).toBe(world.decorations.length);
    expect(world.progress.xp).toBeLessThan(world.progress.xpForNextLevel);
  });

  it("gives every locked decoration an unlock hint", async () => {
    const world = await createSampleRepository().getWorld();
    for (const d of world.decorations.filter((x) => !x.unlocked)) {
      expect(d.unlockHint).toBeTruthy();
    }
  });

  it("has a hotspot for each section and summaries that match", async () => {
    const repo = createSampleRepository();
    const [world, summaries] = await Promise.all([repo.getWorld(), repo.getSectionSummaries()]);
    expect(world.hotspots.map((h) => h.section).sort()).toEqual(summaries.map((s) => s.key).sort());
  });

  it("does not leak shared state between calls", async () => {
    const repo = createSampleRepository();
    const a = await repo.getWorld();
    a.name = "mutated";
    expect((await repo.getWorld()).name).toBe("Our World");
  });

  it("respects the activity limit", async () => {
    expect(await createSampleRepository().getRecentActivity(2)).toHaveLength(2);
  });
});
