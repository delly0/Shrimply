import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.beforeEach(async ({ page }) => {
  await seed(page);
});

test("home shows the terrarium, mascot and storage note", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Our World", level: 1 })).toBeVisible();
  await expect(page.getByTestId("terrarium")).toBeVisible();
  await expect(page.getByTestId("shrimp")).toBeVisible();
  await expect(page.getByTestId("storage-badge")).toContainText("this device only");
  await expect(page.getByText("8 keepsakes")).toBeVisible();
});

test("the shrimp says hello when clicked", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("shrimp").click({ force: true }); // it is gently swimming
  await expect(page.getByRole("status")).toHaveText("hello!");
});

test("the shrimp actually swims", async ({ page }) => {
  await page.goto("/");
  const shrimp = page.getByTestId("shrimp");
  const first = await shrimp.boundingBox();
  await expect
    .poll(
      async () => {
        const b = await shrimp.boundingBox();
        return b && first ? Math.hypot(b.x - first.x, b.y - first.y) : 0;
      },
      { timeout: 15_000 },
    )
    .toBeGreaterThan(20);
});

test("a terrarium hotspot leads to its section", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("hotspot-adventures").click();
  await expect(page).toHaveURL(/\/adventures$/);
  await expect(page.getByRole("heading", { name: "Adventures", level: 1 })).toBeVisible();
});

test("every section is reachable from the navigation", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  for (const [label, path] of [
    ["Adventures", "adventures"],
    ["Memories", "memories"],
    ["Notes", "notes"],
    ["Collections", "collections"],
  ] as const) {
    await nav.getByRole("link", { name: new RegExp(label) }).click();
    await expect(page).toHaveURL(new RegExp(`/${path}$`));
    await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute("href", `/${path}`);
  }
  await nav.getByRole("link", { name: /World/ }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("no horizontal scroll at this viewport", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("respects reduced motion by keeping the shrimp still", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("http://localhost:3100/");
  const shrimp = page.getByTestId("shrimp");
  const a = await shrimp.boundingBox();
  await page.waitForTimeout(3500);
  const b = await shrimp.boundingBox();
  expect(Math.abs(b!.x - a!.x) + Math.abs(b!.y - a!.y)).toBeLessThan(2);
  await ctx.close();
});

test("arranging the terrarium: drag and keys move a keepsake, and it stays put", async ({
  page,
}) => {
  await page.goto("/");
  const terrarium = page.getByTestId("terrarium");
  const shape = () => page.locator('[data-memory="m4"]');
  const before = await shape().boundingBox();

  await page.getByRole("button", { name: "Arrange" }).click();
  const handle = page.getByRole("button", { name: "Move Glasshouse day" });
  const box = (await handle.boundingBox())!;
  const frame = (await terrarium.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(frame.x + frame.width * 0.9, frame.y + frame.height * 0.8, { steps: 6 });
  await page.mouse.up();

  await expect.poll(async () => (await shape().boundingBox())!.x).toBeGreaterThan(before!.x + 20);
  const moved = (await shape().boundingBox())!;

  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await shape().boundingBox())!.x).toBeLessThan(moved.x);
  const nudged = (await shape().boundingBox())!;

  await page.reload();
  await expect(page.getByText("8 keepsakes")).toBeVisible();
  const after = (await shape().boundingBox())!;
  expect(Math.abs(after.x - nudged.x)).toBeLessThan(3);

  await page.getByRole("button", { name: "Arrange" }).click();
  await page.getByText("Put them back").click();
  await expect
    .poll(async () => Math.abs((await shape().boundingBox())!.x - before!.x))
    .toBeLessThan(3);
});

test("two shrimp, colour choice, closing a terrarium and visiting it on the shelf", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("shrimp")).toHaveAttribute("data-color", "coral");
  await expect(page.getByTestId("shrimp-partner")).toBeVisible();

  await page.getByRole("radio", { name: "Lilac" }).click();
  await expect(page.getByTestId("shrimp")).toHaveAttribute("data-color", "lilac");
  await page.reload();
  await expect(page.getByTestId("shrimp")).toHaveAttribute("data-color", "lilac");

  await page.getByRole("button", { name: "Close this terrarium" }).click();
  await page.getByLabel(/A name for it/).fill("Winter 2026");
  await page.getByRole("button", { name: "Close it" }).click();
  await expect(page.getByText("0 keepsakes")).toBeVisible();
  await expect(page.getByTestId("shrimp")).toHaveAttribute("data-color", "lilac");

  await page.getByRole("link", { name: "Our shelf" }).click();
  await expect(page.getByRole("heading", { name: "Our shelf" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Winter 2026" })).toBeVisible();
  await page.getByRole("button", { name: "Look inside" }).click();
  await expect(page.getByRole("heading", { name: "Winter 2026", level: 1 })).toBeVisible();
  await expect(page.getByTestId("keepsake")).toHaveCount(8);
  await page.getByRole("link", { name: "Back to the shelf" }).click();
  await expect(page.getByRole("heading", { name: "Our shelf" })).toBeVisible();
});
