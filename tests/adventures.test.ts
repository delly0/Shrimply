import { describe, expect, it } from "vitest";
import {
  emptyAdventureInput,
  isValidDay,
  validateAdventureInput,
  xpFor,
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

  it("rejects unknown categories, statuses and quest levels", () => {
    const bad = (over: Record<string, unknown>) =>
      ({ ...valid(), ...over }) as unknown as ReturnType<typeof valid>;
    expect(errorsFor(bad({ category: "nope" })).category).toBeTruthy();
    expect(errorsFor(bad({ status: "nope" })).status).toBeTruthy();
    expect(errorsFor(bad({ questLevel: "epic" })).questLevel).toBeTruthy();
  });

  it("reports every problem at once", () => {
    const errs = errorsFor({ ...valid(), title: "", link: "nope" });
    expect(Object.keys(errs).sort()).toEqual(["link", "title"]);
  });
});

describe("xpFor", () => {
  it("gives plain adventures a small amount and quests more", () => {
    expect(xpFor({ questLevel: null })).toBe(10);
    expect(xpFor({ questLevel: "cosy" })).toBe(20);
    expect(xpFor({ questLevel: "curious" })).toBe(40);
    expect(xpFor({ questLevel: "bold" })).toBe(60);
  });
});
