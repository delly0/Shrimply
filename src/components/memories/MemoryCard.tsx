import type { Memory } from "@/lib/data/types";
import { formatDayLong } from "@/lib/format";
import { MemoryMedia } from "./MemoryMedia";

/** A small, stable tilt per memory so the scrapbook looks hand-placed. */
export function tiltFor(id: string): number {
  let sum = 0;
  for (const ch of id) sum += ch.charCodeAt(0);
  return ((sum % 7) - 3) * 0.7; // -2.1° … 2.1°
}

export function MemoryCard({
  memory: m,
  keptBy,
  onOpen,
}: {
  memory: Memory;
  /** Who kept it, when the world has more than one person. */
  keptBy?: string;
  onOpen: (m: Memory) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(m)}
      aria-label={`Open memory: ${m.title}`}
      data-testid="memory-card"
      className="group relative block w-full cursor-pointer text-left"
      style={{ "--tilt": `${tiltFor(m.id)}deg` } as React.CSSProperties}
    >
      <span
        aria-hidden="true"
        className="bg-terracotta/40 absolute -top-2 left-1/2 z-10 h-5 w-16 -translate-x-1/2 rotate-[-3deg] rounded-[2px] shadow-sm"
      />
      <span className="bg-ivory shadow-glass block [transform:rotate(var(--tilt))] rounded-[3px] p-3 pb-4 transition duration-300 group-hover:-translate-y-1 group-hover:[transform:rotate(0deg)]">
        <span className="block aspect-[4/3] overflow-hidden rounded-[2px]">
          <MemoryMedia memory={m} />
        </span>
        <span className="mt-3 block font-serif text-lg leading-snug">{m.title}</span>
        {m.caption && (
          <span className="text-bark font-hand block text-xl leading-tight">{m.caption}</span>
        )}
        <span className="text-forest/60 mt-1 flex flex-wrap items-center gap-x-2 text-xs">
          <span>{formatDayLong(m.date)}</span>
          {m.location && <span>· {m.location}</span>}
          {m.photos.length > 1 && <span>· {m.photos.length} photos</span>}
          {keptBy && <span data-testid="kept-by">· Kept by {keptBy}</span>}
        </span>
      </span>
    </button>
  );
}
