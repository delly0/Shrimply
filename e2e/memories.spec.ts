import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const cards = (page: Page) => page.getByTestId("memory-card");

test.beforeEach(async ({ page }) => {
  await page.goto("/memories");
  await expect(cards(page)).toHaveCount(8);
});

test("filters by album, tag and search, and switches to the timeline", async ({ page }) => {
  await page.getByRole("button", { name: /^Little trips/ }).click();
  await expect(cards(page)).toHaveCount(4);
  await page.getByRole("button", { name: /^All memories/ }).click();
  await page.getByRole("searchbox", { name: "Search memories" }).fill("dumplings");
  await expect(cards(page)).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search memories" }).fill("");

  await page.getByRole("button", { name: "Timeline" }).click();
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Open memory: Picnic by the river/ })).toBeVisible();
});

test("opens a memory and links to its adventure", async ({ page }) => {
  await cards(page).filter({ hasText: "Picnic by the river" }).click();
  const dialog = page.getByRole("dialog", { name: "Picnic by the river" });
  await expect(dialog).toContainText("From the adventure");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("keeps a memory with a photo, and it survives reload and reset", async ({ page }) => {
  await page.getByRole("button", { name: "Keep a memory" }).click();
  const dialog = page.getByRole("dialog", { name: "Keep a memory" });
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog.getByText("Give this memory a name")).toBeVisible();

  await dialog.getByLabel("What happened?").fill("Lantern walk");
  await dialog.getByLabel("A short caption").fill("So many little lights");
  await dialog.getByLabel("Tags (optional)").fill("cosy, night");
  await dialog.getByLabel("Photos (optional)").setInputFiles(path.join(__dirname, "photo.png"));
  await expect(dialog.getByAltText("Chosen photo 1")).toBeVisible();
  await dialog.getByLabel("Album", { exact: true }).selectOption({ label: "＋ New album…" });
  await dialog.getByLabel("New album name").fill("Night walks");
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toBeHidden();

  await expect(cards(page)).toHaveCount(9);
  await expect(page.getByRole("button", { name: /^Night walks/ })).toBeVisible();
  await page.reload();
  await expect(cards(page)).toHaveCount(9);
  await expect(page.getByRole("button", { name: /Open memory: Lantern walk/ })).toBeVisible();

  // Reset lives on the adventures page.
  await page.goto("/adventures");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("button", { name: "Yes, reset everything" }).click();
  await page.goto("/memories");
  await expect(cards(page)).toHaveCount(8);
});

test("creates and deletes an album, keeping its memories", async ({ page }) => {
  await page.getByRole("button", { name: "New album" }).click();
  const dialog = page.getByRole("dialog", { name: "New album" });
  await dialog.getByRole("button", { name: "Create album" }).click();
  await expect(dialog.getByRole("alert").or(dialog.locator("#album-name-error"))).toBeVisible();
  await dialog.getByLabel("Album name").fill("Winter");
  await dialog.getByRole("button", { name: "Create album" }).click();
  await expect(page.getByRole("button", { name: /^Winter/ })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: /^Firsts/ }).click();
  await page.getByRole("button", { name: "Delete this album" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete album" }).click();
  await expect(page.getByRole("button", { name: /^Firsts/ })).toBeHidden();
  await expect(cards(page)).toHaveCount(8);
});

test("completing an adventure offers to keep a memory", async ({ page }) => {
  await page.goto("/adventures");
  await page.getByRole("button", { name: /Mark “Night markets” done/ }).click();
  await page.getByTestId("toast").getByRole("button", { name: "Keep a memory" }).click();
  const dialog = page.getByRole("dialog", { name: "Keep a memory" });
  await expect(dialog.getByLabel("What happened?")).toHaveValue("Night markets");
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/memories$/);
  await expect(page.getByRole("button", { name: /Open memory: Night markets/ })).toBeVisible();
});
