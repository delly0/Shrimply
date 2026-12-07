import { expect, test } from "@playwright/test";

// No seeding here: this is what a brand-new visitor sees.
test("the app starts empty, with no made-up content", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("0 keepsakes")).toBeVisible();
  await expect(page.getByText(/Nothing yet. The first memory/)).toBeVisible();
  await expect(page.getByTestId("keepsake")).toHaveCount(0);

  await page.goto("/memories");
  await expect(page.getByTestId("empty-state")).toContainText("No memories yet");
  await page.goto("/adventures");
  await expect(page.getByTestId("empty-state")).toBeVisible();
  await expect(page.getByTestId("adventure-card")).toHaveCount(0);
});

test("the very first memory starts the terrarium", async ({ page }) => {
  await page.goto("/memories");
  await page.getByRole("button", { name: "Keep a memory" }).click();
  const dialog = page.getByRole("dialog", { name: "Keep a memory" });
  await dialog.getByLabel("What happened?").fill("Our first photo together");
  await dialog.getByRole("button", { name: "Keep it" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByTestId("memory-card")).toHaveCount(1);
  await page.goto("/");
  await expect(page.getByText("1 keepsake", { exact: true })).toBeVisible();
});
