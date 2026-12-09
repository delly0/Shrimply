import { describe, expect, it } from "vitest";
import { calendarEvents, isoDay, monthGrid, shiftMonth } from "@/lib/data/calendar";

const adv = (over = {}) => ({
  id: "a1",
  title: "Picnic",
  status: "planned" as const,
  proposedDate: "2026-12-20" as string | null,
  completedDate: null as string | null,
  ...over,
});

describe("calendar events", () => {
  it("puts planned ideas on their hoped-for day, done ones on the day they happened, and memories on theirs", () => {
    const events = calendarEvents(
      [
        adv(),
        adv({
          id: "a2",
          title: "Markets",
          status: "completed",
          proposedDate: "2026-11-01",
          completedDate: "2026-11-09",
        }),
        adv({ id: "a3", title: "Someday", status: "wishlist", proposedDate: null }),
      ],
      [{ id: "m1", title: "River", date: "2026-11-09" }],
    );
    expect(events.map((e) => [e.date, e.kind, e.title])).toEqual([
      ["2026-11-09", "done", "Markets"],
      ["2026-11-09", "memory", "River"],
      ["2026-12-20", "planned", "Picnic"],
    ]);
    expect(events.find((e) => e.kind === "memory")?.href).toBe("/memories?open=m1");
  });
});

describe("month grid", () => {
  it("covers whole Monday-first weeks and marks days outside the month", () => {
    const weeks = monthGrid(2026, 11, []); // December 2026 starts on a Tuesday
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0][0]).toMatchObject({ date: "2026-11-30", inMonth: false });
    expect(weeks[0][1]).toMatchObject({ date: "2026-12-01", day: 1, inMonth: true });
    const last = weeks[weeks.length - 1];
    expect(last[6].date).toBe("2027-01-03");
    expect(weeks.flat().filter((d) => d.inMonth)).toHaveLength(31);
  });

  it("handles a month that starts on Monday and fits four weeks", () => {
    const weeks = monthGrid(2027, 1, []); // Feb 2027: Mon 1st, 28 days
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0].date).toBe("2027-02-01");
  });

  it("attaches events to their day", () => {
    const events = calendarEvents([adv()], []);
    const day = monthGrid(2026, 11, events)
      .flat()
      .find((d) => d.date === "2026-12-20")!;
    expect(day.events).toHaveLength(1);
  });

  it("moves between months across years", () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, month: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, month: 11 });
    expect(isoDay(2026, 0, 5)).toBe("2026-01-05");
  });
});
