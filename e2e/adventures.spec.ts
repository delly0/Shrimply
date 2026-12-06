import { expect, test, type Page } from "@playwright/test";

const card = (page: Page, title: string) =>
  page.getByTestId("adventure-card").filter({ hasText: title });
const progress = (page: Page) => page.getByRole("progressbar");

async function addAdventure(page: Page, title: string) {
  await page.getByRole("button", { name: "Add an adventure" }).click();
  const dialog = page.getByRole("dialog", { name: "Add an adventure" });
  await dialog.getByLabel("What's the adventure?").fill(title);
  await dialog.getByRole("button", { name: "Add it" }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/adventures");
  await expect(card(page, "Night markets")).toBeVisible();
});

test("shows seeded adventures and filters by status", async ({ page }) => {
  await expect(page.getByRole("button", { name: /^All 11/ })).toBeVisible();
  await page.getByRole("button", { name: /^Planned/ }).click();
  await expect(page.getByTestId("adventure-card")).toHaveCount(2);
  await page.getByRole("button", { name: /^Wishlist/ }).click();
  await expect(page.getByTestId("adventure-card")).toHaveCount(3);
});

test("adding validates, saves and survives a reload", async ({ page }) => {
  await page.getByRole("button", { name: "Add an adventure" }).click();
  const dialog = page.getByRole("dialog", { name: "Add an adventure" });
  await dialog.getByRole("button", { name: "Add it" }).click();
  await expect(dialog.getByText("Give it a name")).toBeVisible();
  await expect(dialog.getByLabel("What's the adventure?")).toBeFocused();

  await dialog.getByLabel("What's the adventure?").fill("Lantern walk");
  await dialog.getByLabel("Where?").fill("Old town");
  await dialog.getByRole("button", { name: "Add it" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, "Lantern walk")).toContainText("Old town");
  await expect(page.getByTestId("toast")).toContainText("Added");

  await page.reload();
  await expect(card(page, "Lantern walk")).toBeVisible();
});

test("marking done awards XP and the world grows on the home screen", async ({ page }) => {
  await page.goto("/");
  const before = Number(await progress(page).getAttribute("aria-valuenow"));
  await page.goto("/adventures");

  await card(page, "Ramen night")
    .getByRole("button", { name: /Mark .* done/ })
    .click();
  await expect(page.getByTestId("toast")).toContainText("+20 XP");
  await expect(card(page, "Ramen night")).toHaveCount(1);
  await expect(card(page, "Ramen night")).toHaveAttribute("data-status", "completed");

  // Client-side navigation keeps the same in-browser store.
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  await nav.getByRole("link", { name: /World/ }).click();
  await expect(progress(page)).toHaveAttribute("aria-valuenow", String(before + 20));
  await expect(page.getByText("“Ramen night” was completed")).toBeVisible();
});

test("enough XP unlocks a decoration and says so", async ({ page }) => {
  // 190 XP to start; the bold quest on the wishlist is worth 60, reaching the 250 XP pebble path.
  await card(page, "Weekend by the coast")
    .getByRole("button", { name: /Mark .* done/ })
    .click();
  await expect(page.getByTestId("toast")).toContainText("New in the world: Pebble path");
});

test("completed adventures appear on a timeline", async ({ page }) => {
  await page.getByRole("button", { name: /^Completed/ }).click();
  const timeline = page.getByTestId("timeline");
  await expect(timeline).toContainText("December 2026");
  await expect(timeline).toContainText("Picnic by the river");
  await expect(timeline).toContainText("Sunrise walk");
});

test("quest ideas prefill the form with XP", async ({ page }) => {
  await page.getByRole("button", { name: /Have a picnic/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("What's the adventure?")).toHaveValue("Have a picnic");
  await expect(dialog.getByText("Earns 20 XP")).toBeVisible();
});

test("planning, editing and removing work", async ({ page }) => {
  await card(page, "Ramen night").getByRole("button", { name: /^Plan/ }).click();
  const dialog = page.getByRole("dialog", { name: "Edit adventure" });
  await dialog.getByLabel("When? (optional)").fill("2027-01-10");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(card(page, "Ramen night")).toHaveAttribute("data-status", "planned");
  await expect(card(page, "Ramen night")).toContainText("Hoping for");

  await card(page, "Ramen night")
    .getByRole("button", { name: /^Delete/ })
    .click();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(card(page, "Ramen night")).toHaveCount(0);
});

test("Escape closes dialogs and focus returns to the button", async ({ page }) => {
  const add = page.getByRole("button", { name: "Add an adventure" });
  await add.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(add).toBeFocused();
});

test("demo data can be reset", async ({ page }) => {
  await addAdventure(page, "Temporary idea");
  await expect(card(page, "Temporary idea")).toBeVisible();
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("button", { name: "Yes, reset everything" }).click();
  await expect(card(page, "Temporary idea")).toHaveCount(0);
  await page.reload();
  await expect(card(page, "Night markets")).toBeVisible();
  await expect(card(page, "Temporary idea")).toHaveCount(0);
});

test("the page does not scroll sideways", async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
