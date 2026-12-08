import type { Memory } from "@/lib/data/types";
import { MemoryArt } from "./MemoryArt";
import { SketchArt } from "./SketchArt";

/** The picture for a memory: its first photo, or its illustration. Decorative on cards. */
export function MemoryMedia({ memory, className = "" }: { memory: Memory; className?: string }) {
  if (memory.photos[0]) {
    return (
      // Data URLs from the browser; next/image can't optimise these.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={memory.photos[0]} alt="" className={`h-full w-full object-cover ${className}`} />
    );
  }
  if (memory.sketch)
    return <SketchArt sketch={memory.sketch} className={`h-full w-full p-3 ${className}`} />;
  return <MemoryArt art={memory.art ?? "leaf"} className={`h-full w-full ${className}`} />;
}
