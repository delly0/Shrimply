import type { Adventure, Memory } from "./types";

export type CalendarKind = "planned" | "done" | "memory";

export interface CalendarEvent {
  id: string;
  kind: CalendarKind;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** Where it leads in the app. */
  href: string;
}

/** Planned ideas on their hoped-for day, finished ones on the day they happened, memories on theirs. */
export function calendarEvents(
  adventures: Pick<Adventure, "id" | "title" | "status" | "proposedDate" | "completedDate">[],
  memories: Pick<Memory, "id" | "title" | "date">[],
): CalendarEvent[] {
  const out: CalendarEvent[] = [];
  for (const a of adventures) {
    if (a.status === "completed" && a.completedDate)
      out.push({
        id: `a_${a.id}`,
        kind: "done",
        title: a.title,
        date: a.completedDate,
        href: "/adventures",
      });
    else if (a.status !== "completed" && a.proposedDate)
      out.push({
        id: `a_${a.id}`,
        kind: "planned",
        title: a.title,
        date: a.proposedDate,
        href: "/adventures",
      });
  }
  for (const m of memories)
    out.push({
      id: `m_${m.id}`,
      kind: "memory",
      title: m.title,
      date: m.date,
      href: `/memories?open=${m.id}`,
    });
  return out.sort((a, b) =>
    a.date === b.date ? a.title.localeCompare(b.title) : a.date < b.date ? -1 : 1,
  );
}

export interface CalendarDay {
  date: string;
  day: number;
  inMonth: boolean;
  events: CalendarEvent[];
}

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Whole weeks (Monday first) covering a month. `month` is 0-11. */
export function monthGrid(year: number, month: number, events: CalendarEvent[]): CalendarDay[][] {
  const byDate = new Map<string, CalendarEvent[]>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const first = new Date(Date.UTC(year, month, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const start = Date.UTC(year, month, 1 - lead);
  const total = Math.ceil((lead + new Date(Date.UTC(year, month + 1, 0)).getUTCDate()) / 7) * 7;
  const days: CalendarDay[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(start + i * 86400000);
    const date = isoDay(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    days.push({
      date,
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === month,
      events: byDate.get(date) ?? [],
    });
  }
  return Array.from({ length: total / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
}

/** Moves a year/month pair by whole months. */
export function shiftMonth(year: number, month: number, by: number) {
  const t = year * 12 + month + by;
  return { year: Math.floor(t / 12), month: ((t % 12) + 12) % 12 };
}
