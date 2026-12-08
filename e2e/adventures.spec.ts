import { expect, test, type Page } from "@playwright/test";
import { seed } from "./seed";

const card = (page: Page, title: string) =>
  page.getByTestId("adventure-card").filter({ hasText: title });

async function addAdventure(page: Page, title: string) {
  await page.getByRole("button", { name: "Add an adventure" }).click();
  const dialog = page.getByRole("dialog", { name: "Add an adventure" });
  await dialog.getByLabel("What's the adventure?").fill(title);
  await dialog.getByRole("button", { name: "Add it" }).click();
  await expect(dialog).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await seed(page);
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

test("marking done is celebrated, and the world only grows once a memory is kept", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByText("8 keepsakes")).toBeVisible();
  await page.goto("/adventures");

  await card(page, "Ramen night")
    .getByRole("button", { name: /Mark .* done/ })
    .click();
  await expect(page.getByTestId("toast")).toContainText("Ramen night");
  await expect(card(page, "Ramen night")).toHaveAttribute("data-status", "completed");

  // Client-side navigation keeps the same in-browser store. Completing alone adds nothing.
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  await nav.getByRole("link", { name: /World/ }).click();
  await expect(page.getByText("8 keepsakes")).toBeVisible();
  await expect(page.getByText("“Ramen night” was completed")).toBeVisible();
});

test("completed adventures appear on a timeline", async ({ page }) => {
  await page.getByRole("button", { name: /^Completed/ }).click();
  const timeline = page.getByTestId("timeline");
  await expect(timeline).toContainText("December 2026");
  await expect(timeline).toContainText("Picnic by the river");
  await expect(timeline).toContainText("Sunrise walk");
});

test("ideas prefill the form", async ({ page }) => {
  await page.getByRole("button", { name: /Have a picnic/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("What's the adventure?")).toHaveValue("Have a picnic");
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

test("everything on this device can be cleared", async ({ page }) => {
  await addAdventure(page, "Temporary idea");
  await expect(card(page, "Temporary idea")).toBeVisible();
  await page.getByRole("button", { name: "Clear all data on this device" }).click();
  await page.getByRole("button", { name: "Yes, clear everything" }).click();
  await expect(card(page, "Temporary idea")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await expect(card(page, "Night markets")).toHaveCount(0);
});

test("the page does not scroll sideways", async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("lists: add a film to Watch together, find it there, and mark it done", async ({ page }) => {
  await page.goto("/adventures");
  const lists = page.getByRole("group", { name: "Filter by list" });
  await expect(lists.getByRole("button", { name: /^Date ideas 8/ })).toBeVisible();
  await expect(lists.getByRole("button", { name: /^Places 3/ })).toBeVisible();

  await lists.getByRole("button", { name: /^Watch together/ }).click();
  await page.getByRole("button", { name: "Add an adventure" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Category")).toContainText("Documentary");
  await dialog.getByLabel("Category").selectOption("film");
  await dialog.getByLabel("What's the adventure?").fill("Cosy film night");
  await dialog.getByRole("button", { name: "Add it" }).click();

  const card = page.getByTestId("adventure-card").filter({ hasText: "Cosy film night" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("Watch together");
  await expect(lists.getByRole("button", { name: /^Watch together 1/ })).toBeVisible();

  await lists.getByRole("button", { name: /^Places/ }).click();
  await expect(
    page.getByTestId("adventure-card").filter({ hasText: "Cosy film night" }),
  ).toHaveCount(0);

  await lists.getByRole("button", { name: /^Watch together/ }).click();
  await page.getByRole("button", { name: "Mark “Cosy film night” done" }).click();
  await expect(
    page.getByTestId("toast").filter({ hasText: "“Cosy film night” is done" }),
  ).toBeVisible();
  await page.reload();
  await lists.getByRole("button", { name: /^Watch together 1/ }).click();
  await expect(
    page.getByTestId("adventure-card").filter({ hasText: "Cosy film night" }),
  ).toHaveAttribute("data-status", "completed");
});
