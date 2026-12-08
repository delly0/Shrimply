import type { Page } from "@playwright/test";
import { fixtureState } from "../tests/fixtures";

/**
 * The app starts empty, so browser tests fill localStorage with fictional fixture data
 * before the page loads. It is seeded once per tab (a sessionStorage flag), so reloads
 * keep changes and "clear everything" really leaves the app empty.
 */
export async function seed(page: Page, extraMemories: Record<string, unknown>[] = []) {
  const state = { ...fixtureState, memories: [...fixtureState.memories, ...extraMemories] };
  await page.addInitScript((state) => {
    if (sessionStorage.getItem("e2e-seeded")) return;
    sessionStorage.setItem("e2e-seeded", "1");
    localStorage.setItem("shrimply:local:v1", JSON.stringify(state));
  }, state);
}
