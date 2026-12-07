import Link from "next/link";
import { categoryLabel } from "@/lib/data/adventures";
import { QUEST_LEVELS } from "@/lib/data/adventures";
import type { Adventure } from "@/lib/data/types";
import { formatDayLong } from "@/lib/format";
import { btnGhost, btnPrimary, btnQuiet } from "@/components/ui/styles";

interface Props {
  adventure: Adventure;
  busy: boolean;
  /** Id of a memory already kept for this adventure, if any. */
  memoryId?: string;
  onComplete: (a: Adventure) => void;
  onPlan: (a: Adventure) => void;
  onEdit: (a: Adventure) => void;
  onDelete: (a: Adventure) => void;
}

const pill = "rounded-full px-2.5 py-0.5 text-xs";

export function AdventureCard({
  adventure: a,
  busy,
  memoryId,
  onComplete,
  onPlan,
  onEdit,
  onDelete,
}: Props) {
  const quest = QUEST_LEVELS.find((q) => q.key === a.questLevel);
  const done = a.status === "completed";
  const hasMore = Boolean(a.notes || a.link);

  return (
    <article
      data-testid="adventure-card"
      data-status={a.status}
      className={`shadow-glass flex h-full flex-col gap-3 rounded-[1.5rem] border border-white/50 p-5 backdrop-blur-sm ${done ? "bg-sage/30" : "bg-ivory/70"}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`${pill} bg-water/70`}>{categoryLabel(a.category)}</span>
        {quest ? (
          <span className={`${pill} bg-terracotta/20 text-bark`}>
            Quest · {quest.label} · {a.xp} XP
          </span>
        ) : (
          <span className={`${pill} text-forest/60`}>{a.xp} XP</span>
        )}
      </div>

      <div>
        <h3 className="text-xl leading-snug">{a.title}</h3>
        {a.description && <p className="text-forest/80 mt-1 text-sm">{a.description}</p>}
      </div>

      <p className="text-forest/70 text-sm">
        {[
          a.location,
          done && a.completedDate
            ? `Done ${formatDayLong(a.completedDate)}`
            : a.proposedDate
              ? `Hoping for ${formatDayLong(a.proposedDate)}`
              : "",
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>

      {hasMore && (
        <details className="text-sm">
          <summary className="text-fern cursor-pointer">Planning notes</summary>
          <div className="text-forest/80 mt-2 flex flex-col gap-1">
            {a.notes && <p>{a.notes}</p>}
            {a.link && (
              <a
                href={a.link}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fern w-fit underline underline-offset-2"
              >
                Open link
              </a>
            )}
          </div>
        </details>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {!done && (
          <button
            type="button"
            className={btnPrimary}
            disabled={busy}
            onClick={() => onComplete(a)}
            aria-label={`Mark “${a.title}” done`}
          >
            Mark done
          </button>
        )}
        {done && (
          <Link
            href={memoryId ? `/memories?open=${memoryId}` : `/memories?from=${a.id}`}
            className={memoryId ? btnGhost : btnPrimary}
            aria-label={`${memoryId ? "See the memory of" : "Keep a memory of"} “${a.title}”`}
          >
            {memoryId ? "See memory" : "Keep a memory"}
          </Link>
        )}
        {a.status === "wishlist" && (
          <button
            type="button"
            className={btnGhost}
            onClick={() => onPlan(a)}
            aria-label={`Plan “${a.title}”`}
          >
            Plan it
          </button>
        )}
        <span className="ml-auto flex gap-1">
          <button
            type="button"
            className={btnQuiet}
            onClick={() => onEdit(a)}
            aria-label={`Edit “${a.title}”`}
          >
            Edit
          </button>
          <button
            type="button"
            className={btnQuiet}
            onClick={() => onDelete(a)}
            aria-label={`Delete “${a.title}”`}
          >
            Delete
          </button>
        </span>
      </div>
    </article>
  );
}
