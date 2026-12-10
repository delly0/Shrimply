import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.beforeEach(async ({ page }) => {
  await seed(page);
  await page.goto("/collections");
  await expect(page.getByRole("heading", { name: "Collections", level: 1 })).toBeVisible();
});

test("starts a collection, adds things, keeps them after reload", async ({ page }) => {
  await expect(page.getByText(/Nothing collected yet/)).toBeVisible();
  await page.getByRole("button", { name: "Start a collection" }).click();
  await page.getByLabel("What are you collecting?").fill("Favourite songs");
  await page.getByRole("button", { name: "Start it" }).click();
  const card = page.getByRole("article").filter({ hasText: "Favourite songs" });
  await expect(card).toBeVisible();

  await card.getByLabel("Add to Favourite songs").fill("Rainy afternoon");
  await card.getByRole("button", { name: "Add", exact: true }).click();
  await expect(card.getByText("Rainy afternoon")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("article").filter({ hasText: "Rainy afternoon" })).toBeVisible();
});

test("the home summary counts collections", async ({ page }) => {
  await page.getByRole("button", { name: "Start a collection" }).click();
  await page.getByLabel("What are you collecting?").fill("Walks");
  await page.getByRole("button", { name: "Start it" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.goto("/");
  await expect(page.getByText("1 collection, 0 things gathered")).toBeVisible();
});

test("an item can point at a memory, and the memory says which collection it is in", async ({
  page,
}) => {
  await page.goto("/memories");
  await page
    .getByRole("button", { name: /^Open/ })
    .first()
    .click()
    .catch(() => {});
  await page.goto("/collections");
  await page.getByRole("button", { name: "Start a collection" }).click();
  await page.getByLabel("What are you collecting?").fill("Keepers");
  await page.getByRole("button", { name: "Start it" }).click();
  const card = page.getByRole("article").filter({ hasText: "Keepers" });
  await card.getByLabel("Add to Keepers").fill("The good one");
  const select = card.getByLabel(/Link a memory to Keepers/);
  const first = await select.locator("option").nth(1).getAttribute("value");
  await select.selectOption(first!);
  await card.getByRole("button", { name: "Add", exact: true }).click();
  const link = card.getByRole("link", { name: /^Memory:/ });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Keepers" })).toBeVisible();
});
