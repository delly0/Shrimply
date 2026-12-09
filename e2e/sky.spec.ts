import { expect, test } from "@playwright/test";
import { seed } from "./seed";

test.use({ timezoneId: "Europe/London" });

test("the terrarium follows the real season and time of day", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-20T22:30:00Z"));
  await seed(page);
  await page.goto("/");
  const tank = page.getByTestId("terrarium");
  await expect(tank).toHaveAttribute("data-phase", "night");
  await expect(tank).toHaveAttribute("data-season", "winter");
  await expect(page.getByTestId("glow").first()).toBeAttached();
});

test("it is plain daylight at midday in summer", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-07-10T12:00:00Z"));
  await seed(page);
  await page.goto("/");
  const tank = page.getByTestId("terrarium");
  await expect(tank).toHaveAttribute("data-season", "summer");
  await expect(tank).toHaveAttribute("data-phase", "day");
  await expect(page.getByTestId("glow")).toHaveCount(0);
});
