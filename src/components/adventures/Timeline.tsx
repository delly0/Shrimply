import Link from "next/link";
import type { Adventure } from "@/lib/data/types";
import { categoryLabel } from "@/lib/data/adventures";
import { formatDayLong } from "@/lib/format";

const monthFmt = new Intl.DateTimeFormat("en-AU", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Completed adventures, newest first, grouped by month. */
export function Timeline({
  items,
  memoryIds = {},
}: {
  items: Adventure[];
  /** Memory id per adventure id, for adventures that already have one. */
  memoryIds?: Record<string, string>;
}) {
  const sorted = [...items].sort((a, b) =>
    (a.completedDate ?? "") < (b.completedDate ?? "") ? 1 : -1,
  );
  const groups: { month: string; items: Adventure[] }[] = [];
  for (const a of sorted) {
    const month = a.completedDate ? monthFmt.format(new Date(a.completedDate)) : "Undated";
    const last = groups[groups.length - 1];
    if (last && last.month === month) last.items.push(a);
    else groups.push({ month, items: [a] });
  }

  return (
    <ol data-testid="timeline" className="flex flex-col gap-8">
      {groups.map((g) => (
        <li key={g.month}>
          <h3 className="font-hand text-fern mb-3 text-2xl">{g.month}</h3>
          <ul className="border-sage/70 flex flex-col border-l-2 pl-5">
            {g.items.map((a) => (
              <li key={a.id} className="relative pb-5 last:pb-0">
                <span
                  className="border-linen bg-fern absolute top-1.5 -left-[1.72rem] size-3 rounded-full border-2"
                  aria-hidden="true"
                />
                <p className="font-serif text-lg leading-snug">{a.title}</p>
                <p className="text-forest/70 text-sm">
                  {[
                    a.completedDate ? formatDayLong(a.completedDate) : "",
                    a.location,
                    categoryLabel(a.category),
                    `+${a.xp} XP`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {a.description && <p className="text-forest/80 mt-0.5 text-sm">{a.description}</p>}
                <Link
                  href={
                    memoryIds[a.id] ? `/memories?open=${memoryIds[a.id]}` : `/memories?from=${a.id}`
                  }
                  className="text-fern mt-1 inline-block text-sm underline underline-offset-2"
                  aria-label={`${memoryIds[a.id] ? "See the memory of" : "Keep a memory of"} “${a.title}”`}
                >
                  {memoryIds[a.id] ? "See memory" : "Keep a memory"}
                </Link>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
