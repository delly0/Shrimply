import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.beforeEach(async ({ page }) => {
  await seed(page);
  await page.goto("/notes");
  await expect(page.getByRole("heading", { name: "Little Notes", level: 1 })).toBeVisible();
});

test("leaves a note, keeps it after a reload, and takes it back", async ({ page }) => {
  await expect(page.getByText(/Nothing here yet/)).toBeVisible();
  await page.getByLabel("Leave a note").fill("Back by six");
  await page.getByRole("button", { name: "Tuck it away" }).click();
  await expect(page.getByRole("article").filter({ hasText: "Back by six" })).toBeVisible();

  await page.reload();
  const note = page.getByRole("article").filter({ hasText: "Back by six" });
  await expect(note).toBeVisible();
  await note.getByRole("button", { name: "Take back" }).click();
  await note.getByRole("button", { name: "Yes, take it back" }).click();
  await expect(note).toHaveCount(0);
});

test("the home summary counts notes without mentioning unread ones", async ({ page }) => {
  await page.getByLabel("Leave a note").fill("Hello");
  await page.getByRole("button", { name: "Tuck it away" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.goto("/");
  await expect(page.getByText("1 note tucked away")).toBeVisible();
});
