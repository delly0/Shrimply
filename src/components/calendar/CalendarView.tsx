"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRepoQuery } from "@/lib/data/client";
import { calendarEvents, monthGrid, shiftMonth, type CalendarKind } from "@/lib/data/calendar";
import { formatDayLong, todayISO } from "@/lib/format";
import { Glass } from "@/components/ui/Glass";
import { btnGhost, btnQuiet } from "@/components/ui/styles";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const KIND_LABEL: Record<CalendarKind, string> = {
  planned: "Planned",
  done: "Done",
  memory: "Memory",
};
const DOT: Record<CalendarKind, string> = {
  planned: "bg-terracotta",
  done: "bg-fern",
  memory: "bg-forest",
};

const monthTitle = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 1)).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** A calm month view of what's planned and what happened. It never reminds anyone of anything. */
export function CalendarView() {
  const advQ = useRepoQuery((r) => r.listAdventures());
  const memQ = useRepoQuery((r) => r.listMemories());
  // The date is read after mount so the first render is the same everywhere.
  const [today, setToday] = useState<string | null>(null);
  const [view, setView] = useState<{ year: number; month: number } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const t = todayISO();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the clock once on the client
    setToday(t);
    setView({ year: Number(t.slice(0, 4)), month: Number(t.slice(5, 7)) - 1 });
  }, []);

  const events = useMemo(
    () => calendarEvents(advQ.data ?? [], memQ.data ?? []),
    [advQ.data, memQ.data],
  );
  const weeks = useMemo(
    () => (view ? monthGrid(view.year, view.month, events) : []),
    [view, events],
  );

  if (!view || !today) return <p className="text-forest/60">Looking…</p>;
  const error = advQ.error || memQ.error;
  const selected = picked ?? today;
  const dayEvents = events.filter((e) => e.date === selected);
  const go = (by: number) => {
    setView(shiftMonth(view.year, view.month, by));
    setPicked(null);
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-medium">Calendar</h1>
          <p className="text-forest/80">What&apos;s planned, and what we&apos;ve done.</p>
        </div>
        <Link href="/adventures" className={btnGhost}>
          Back to adventures
        </Link>
      </header>

      {error && (
        <p role="alert" className="text-bark">
          Couldn&apos;t load everything. Try refreshing.
        </p>
      )}

      <Glass as="section" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className={btnQuiet}
            onClick={() => go(-1)}
            aria-label="Previous month"
          >
            ‹
          </button>
          <h2 className="text-xl font-medium" aria-live="polite">
            {monthTitle(view.year, view.month)}
          </h2>
          <button type="button" className={btnQuiet} onClick={() => go(1)} aria-label="Next month">
            ›
          </button>
        </div>

        <div
          role="grid"
          aria-label={monthTitle(view.year, view.month)}
          className="flex flex-col gap-1"
        >
          <div role="row" className="text-forest/60 grid grid-cols-7 text-center text-xs">
            {WEEKDAYS.map((d) => (
              <span key={d} role="columnheader">
                {d}
              </span>
            ))}
          </div>
          {weeks.map((week) => (
            <div role="row" key={week[0].date} className="grid grid-cols-7 gap-1">
              {week.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  role="gridcell"
                  data-testid={`day-${d.date}`}
                  aria-selected={d.date === selected}
                  aria-current={d.date === today ? "date" : undefined}
                  aria-label={`${formatDayLong(d.date)}${d.events.length ? `, ${d.events.length} ${d.events.length === 1 ? "thing" : "things"}` : ""}`}
                  onClick={() => setPicked(d.date)}
                  className={`flex aspect-square flex-col items-center justify-start gap-1 rounded-xl p-1 text-sm transition ${
                    d.inMonth ? "" : "text-forest/35"
                  } ${d.date === selected ? "bg-forest text-ivory" : "hover:bg-water/50"} ${
                    d.date === today && d.date !== selected ? "ring-fern ring-1" : ""
                  }`}
                >
                  {d.day}
                  <span className="flex flex-wrap justify-center gap-0.5" aria-hidden>
                    {[...new Set(d.events.map((e) => e.kind))].map((k) => (
                      <span key={k} className={`h-1.5 w-1.5 rounded-full ${DOT[k]}`} />
                    ))}
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <p className="text-forest/70 flex flex-wrap gap-x-4 text-xs">
          <span>
            <i className={`mr-1 inline-block h-2 w-2 rounded-full ${DOT.planned}`} />
            Planned
          </span>
          <span>
            <i className={`mr-1 inline-block h-2 w-2 rounded-full ${DOT.done}`} />
            Done
          </span>
          <span>
            <i className={`mr-1 inline-block h-2 w-2 rounded-full ${DOT.memory}`} />
            Memory
          </span>
        </p>
      </Glass>

      <section aria-label="Selected day" className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">{formatDayLong(selected)}</h2>
        {dayEvents.length === 0 ? (
          <p className="text-forest/70">Nothing on this day.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {dayEvents.map((e) => (
              <li key={e.id}>
                <Link
                  href={e.href}
                  className="bg-ivory/60 hover:bg-water/40 flex items-center gap-3 rounded-xl px-4 py-3 transition"
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${DOT[e.kind]}`} aria-hidden />
                  <span className="flex-1">{e.title}</span>
                  <span className="text-forest/60 text-xs">{KIND_LABEL[e.kind]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
