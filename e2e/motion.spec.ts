import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.describe("drawn keepsakes that move", () => {
  const drawn = (id: string, title: string, kind: string, x: number) => ({
    id,
    title,
    caption: "",
    body: "",
    date: "2026-12-01",
    location: "",
    tags: [],
    albumId: null,
    adventureId: null,
    photos: [],
    art: null,
    keepsake: null,
    createdAt: `2026-12-0${x}T00:00:00.000Z`,
    sketch: {
      kind,
      strokes: [
        {
          color: "#344c3c",
          width: 5,
          points: [
            [20, 90],
            [50, 15],
            [80, 90],
          ],
        },
      ],
    },
  });
  const memories = [
    drawn("s1", "Still stone", "item", 2),
    drawn("s2", "Pond frog", "animal", 3),
    drawn("s3", "Reed", "plant", 4),
  ];

  test("animals wander, plants sway, items stay still, and arranging pauses them", async ({
    page,
  }) => {
    await seed(page, memories);
    await page.goto("/");
    const animal = page.locator('[data-sketch="animal"] .sketch-animal');
    const plant = page.locator('[data-sketch="plant"] .sketch-plant');
    await expect(animal).toHaveCount(1);
    await expect(plant).toHaveCount(1);
    await expect(page.locator('[data-sketch="item"] g[class]')).toHaveCount(0);

    const first = (await animal.boundingBox())!;
    await expect
      .poll(async () => Math.abs((await animal.boundingBox())!.x - first.x), { timeout: 12000 })
      .toBeGreaterThan(3);

    const sway = (el: typeof plant) =>
      el.evaluate(
        (n) => getComputedStyle(n).animationName + "|" + getComputedStyle(n).animationPlayState,
      );
    expect(await sway(plant)).toBe("sketch-sway|running");
    expect(await sway(animal)).toBe("sketch-wander|running");

    await page.getByRole("button", { name: "Arrange" }).click();
    expect(await sway(animal)).toBe("sketch-wander|paused");
    const held = (await animal.boundingBox())!;
    await page.waitForTimeout(1500);
    const still = (await animal.boundingBox())!;
    expect(Math.abs(still.x - held.x)).toBeLessThan(1);
    await page.getByRole("button", { name: "Done arranging" }).click();
    expect(await sway(animal)).toBe("sketch-wander|running");
  });

  test("everything holds still when motion is reduced", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    await seed(page, memories);
    await page.goto("http://localhost:3100/");
    const animal = page.locator('[data-sketch="animal"] .sketch-animal');
    await expect(animal).toHaveCount(1);
    const a = (await animal.boundingBox())!;
    await page.waitForTimeout(2500);
    const b = (await animal.boundingBox())!;
    expect(Math.abs(b.x - a.x)).toBeLessThan(1);
    await ctx.close();
  });
});
