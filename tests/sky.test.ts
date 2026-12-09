import { describe, expect, it } from "vitest";
import { hemisphereFor, phaseFor, seasonFor } from "@/lib/data/sky";

describe("seasons", () => {
  it("follow the calendar in the north, and flip in the south", () => {
    const d = (m: number) => new Date(2026, m, 15);
    expect([0, 3, 6, 9].map((m) => seasonFor(d(m), "north"))).toEqual([
      "winter",
      "spring",
      "summer",
      "autumn",
    ]);
    expect([0, 3, 6, 9].map((m) => seasonFor(d(m), "south"))).toEqual([
      "summer",
      "autumn",
      "winter",
      "spring",
    ]);
    expect(seasonFor(new Date(2026, 11, 1), "south")).toBe("summer");
    expect(seasonFor(new Date(2026, 4, 31), "north")).toBe("spring");
    expect(seasonFor(new Date(2026, 5, 1), "north")).toBe("summer");
  });

  it("guesses the hemisphere from the time zone", () => {
    expect(hemisphereFor("Australia/Brisbane")).toBe("south");
    expect(hemisphereFor("Pacific/Auckland")).toBe("south");
    expect(hemisphereFor("America/Sao_Paulo")).toBe("south");
    expect(hemisphereFor("Europe/London")).toBe("north");
    expect(hemisphereFor("America/New_York")).toBe("north");
    expect(hemisphereFor(undefined)).toBe("north");
  });
});

describe("time of day", () => {
  it("moves through dawn, day, dusk and night", () => {
    expect([0, 4, 5, 6, 7, 12, 16, 17, 18, 19, 23].map(phaseFor)).toEqual([
      "night",
      "night",
      "dawn",
      "dawn",
      "day",
      "day",
      "day",
      "dusk",
      "dusk",
      "night",
      "night",
    ]);
  });
});
