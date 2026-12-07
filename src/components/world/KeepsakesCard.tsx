import Link from "next/link";
import type { World } from "@/lib/data/types";
import { Glass } from "@/components/ui/Glass";
import { btnGhost } from "@/components/ui/styles";

/** How the world is growing: one keepsake for every memory, bigger when there's a photo. */
export function KeepsakesCard({ progress }: { progress: World["progress"] }) {
  const { memories, withPhotos, withoutPhotos } = progress;
  return (
    <Glass as="section" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg">Our little world</h2>
        <span className="font-hand text-fern text-2xl">
          {memories} {memories === 1 ? "keepsake" : "keepsakes"}
        </span>
      </div>
      <p className="text-forest/80 text-sm">
        {memories === 0
          ? "Nothing here yet. Keep your first memory and the terrarium starts to fill."
          : `Every memory you keep adds something to the terrarium. ${withPhotos} with a photo grew bigger.`}
      </p>
      {withoutPhotos > 0 && (
        <p className="text-forest/70 text-sm">
          {withoutPhotos} {withoutPhotos === 1 ? "memory is" : "memories are"} still waiting for a
          photo.
        </p>
      )}
      <Link href="/memories" className={`${btnGhost} self-start`}>
        Keep a memory
      </Link>
    </Glass>
  );
}
