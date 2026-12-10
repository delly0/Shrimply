"use client";

import { useState } from "react";
import Link from "next/link";
import type { Adventure, Album, Memory } from "@/lib/data/types";
import { formatDayLong } from "@/lib/format";
import { Modal } from "@/components/ui/Modal";
import { btnGhost, btnPrimary } from "@/components/ui/styles";
import { MemoryArt } from "./MemoryArt";

interface Props {
  memory: Memory;
  album?: Album;
  adventure?: Adventure;
  keptBy?: string;
  /** Names of the collections this memory is part of. */
  collections?: string[];
  onClose: () => void;
  onEdit: (m: Memory) => void;
  onDelete: (m: Memory) => void;
}

export function MemoryDetail({
  memory: m,
  album,
  adventure,
  keptBy,
  collections = [],
  onClose,
  onEdit,
  onDelete,
}: Props) {
  const [index, setIndex] = useState(0);
  const photo = m.photos[index];

  return (
    <Modal title={m.title} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="bg-ivory shadow-glass rounded-[3px] p-2">
          <div className="aspect-[4/3] overflow-hidden rounded-[2px]">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo}
                alt={`${m.title}, photo ${index + 1} of ${m.photos.length}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <MemoryArt art={m.art ?? "leaf"} className="h-full w-full" />
            )}
          </div>
        </div>

        {m.photos.length > 1 && (
          <div className="flex gap-2" role="group" aria-label="Photos">
            {m.photos.map((src, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-pressed={i === index}
                className={`size-14 overflow-hidden rounded-lg border-2 ${i === index ? "border-forest" : "border-transparent opacity-70"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {m.caption && <p className="text-bark font-hand text-2xl leading-tight">{m.caption}</p>}

        <p className="text-forest/70 text-sm">
          {[formatDayLong(m.date), m.location, keptBy && `Kept by ${keptBy}`]
            .filter(Boolean)
            .join(" · ")}
        </p>

        {m.body && <p className="text-forest/90 whitespace-pre-line">{m.body}</p>}

        {(album || m.tags.length > 0) && (
          <ul className="flex flex-wrap gap-2 text-xs">
            {album && (
              <li className="bg-water/70 rounded-full px-2.5 py-0.5">Album · {album.name}</li>
            )}
            {m.tags.map((t) => (
              <li key={t} className="bg-sage/40 rounded-full px-2.5 py-0.5">
                #{t}
              </li>
            ))}
          </ul>
        )}

        {collections.length > 0 && (
          <p className="text-sm">
            In{" "}
            <Link href="/collections" className="text-fern underline underline-offset-2">
              {collections.join(", ")}
            </Link>
          </p>
        )}

        {adventure && (
          <p className="text-sm">
            From the adventure{" "}
            <Link href="/adventures" className="text-fern underline underline-offset-2">
              {adventure.title}
            </Link>
          </p>
        )}

        <div className="mt-2 flex flex-wrap justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => onDelete(m)}>
            Delete
          </button>
          <button type="button" className={btnGhost} onClick={() => onEdit(m)}>
            Edit
          </button>
          <button type="button" className={btnPrimary} data-autofocus onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
