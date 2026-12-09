import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.beforeEach(async ({ page }) => {
  await seed(page);
  await page.goto("/adventures");
});

test("opens from adventures, shows a month, pages through months, and never scrolls sideways", async ({
  page,
}) => {
  await page.getByRole("link", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/\/calendar$/);
  await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
  const title = page.getByRole("heading", { level: 2 }).first();
  const before = await title.textContent();
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(title).not.toHaveText(before ?? "");
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(title).toHaveText(before ?? "");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("a day with a kept memory lists it and links to it", async ({ page }) => {
  await page.goto("/calendar");
  // Go back to the month of the first seeded memory and pick its day.
  const day = page.locator('[data-testid^="day-"][aria-label*="1 thing"]').first();
  for (let i = 0; i < 24 && !(await day.count()); i++)
    await page.getByRole("button", { name: "Previous month" }).click();
  await day.click();
  await expect(
    page.getByRole("region", { name: "Selected day" }).getByRole("link").first(),
  ).toBeVisible();
});
