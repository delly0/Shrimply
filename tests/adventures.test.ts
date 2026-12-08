import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  IDEAS,
  categoriesFor,
  categoriesIn,
  emptyAdventureInput,
  isValidDay,
  validateAdventureInput,
} from "@/lib/data/adventures";
import { ValidationError } from "@/lib/data/errors";

const valid = () => ({ ...emptyAdventureInput(), title: "Sunset picnic" });

function errorsFor(input: ReturnType<typeof valid>) {
  try {
    validateAdventureInput(input);
  } catch (e) {
    if (e instanceof ValidationError) return e.errors;
    throw e;
  }
  return {};
}

describe("validateAdventureInput", () => {
  it("accepts a minimal adventure and trims text", () => {
    const out = validateAdventureInput({
      ...valid(),
      title: "  Sunset picnic  ",
      location: " Lookout ",
    });
    expect(out.title).toBe("Sunset picnic");
    expect(out.location).toBe("Lookout");
  });

  it("requires a title", () => {
    expect(errorsFor({ ...valid(), title: "   " }).title).toBeTruthy();
  });

  it("limits title length", () => {
    expect(errorsFor({ ...valid(), title: "x".repeat(81) }).title).toBeTruthy();
    expect(errorsFor({ ...valid(), title: "x".repeat(80) }).title).toBeUndefined();
  });

  it("only allows http(s) links", () => {
    expect(errorsFor({ ...valid(), link: "javascript:alert(1)" }).link).toBeTruthy();
    expect(errorsFor({ ...valid(), link: "not a url" }).link).toBeTruthy();
    expect(errorsFor({ ...valid(), link: "https://example.com/a" }).link).toBeUndefined();
    expect(errorsFor({ ...valid(), link: "" }).link).toBeUndefined();
  });

  it("checks dates are real calendar days", () => {
    expect(isValidDay("2026-12-31")).toBe(true);
    expect(isValidDay("2026-02-30")).toBe(false);
    expect(isValidDay("12/31/2026")).toBe(false);
    expect(errorsFor({ ...valid(), proposedDate: "2026-13-01" }).proposedDate).toBeTruthy();
  });

  it("rejects unknown categories and statuses", () => {
    const bad = (over: Record<string, unknown>) =>
      ({ ...valid(), ...over }) as unknown as ReturnType<typeof valid>;
    expect(errorsFor(bad({ category: "nope" })).category).toBeTruthy();
    expect(errorsFor(bad({ status: "nope" })).status).toBeTruthy();
  });

  it("reports every problem at once", () => {
    const errs = errorsFor({ ...valid(), title: "", link: "nope" });
    expect(Object.keys(errs).sort()).toEqual(["link", "title"]);
  });
});

describe("idea lists", () => {
  const base = { ...emptyAdventureInput(), title: "Something" };
  const check = (over: object) => {
    try {
      validateAdventureInput({ ...base, ...over } as never);
      return null;
    } catch (e) {
      return e instanceof ValidationError ? e.errors : "other";
    }
  };

  it("starts in date ideas", () => {
    expect(emptyAdventureInput().list).toBe("date");
    expect(emptyAdventureInput("watch").list).toBe("watch");
  });

  it("offers each list its own categories", () => {
    expect(categoriesFor("watch").map((c) => c.key)).toEqual([
      "film",
      "series",
      "documentary",
      "anime",
      "other",
    ]);
    expect(categoriesFor("place").map((c) => c.key)).toContain("culture");
    expect(categoriesFor("date").map((c) => c.key)).not.toContain("film");
    expect(categoriesIn("all").length).toBe(CATEGORIES.length);
  });

  it("accepts a category that suits its list", () => {
    expect(check({ list: "watch", category: "series" })).toBeNull();
    expect(check({ list: "place", category: "culture" })).toBeNull();
    expect(check({ list: "date", category: "home" })).toBeNull();
  });

  it("rejects a category from another list, and an unknown list", () => {
    expect(check({ list: "watch", category: "food" })).toMatchObject({
      category: expect.stringContaining("Watch together"),
    });
    expect(check({ list: "date", category: "film" })).toMatchObject({
      category: expect.any(String),
    });
    expect(check({ list: "nope" })).toMatchObject({ list: "Pick a list" });
  });

  it("keeps every suggestion valid for its own list", () => {
    for (const idea of IDEAS)
      expect(check({ title: idea.title, list: idea.list, category: idea.category })).toBeNull();
  });
});
