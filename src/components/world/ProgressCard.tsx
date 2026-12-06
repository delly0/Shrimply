import type { WorldProgress } from "@/lib/data/types";
import { Glass } from "@/components/ui/Glass";

export function ProgressCard({ progress }: { progress: WorldProgress }) {
  const pct = Math.round((progress.xp / progress.xpForNextLevel) * 100);
  return (
    <Glass as="section" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg">Our little world</h2>
        <span className="font-hand text-fern text-2xl">level {progress.level}</span>
      </div>
      <div>
        <div
          role="progressbar"
          aria-label="Progress to next level"
          aria-valuemin={0}
          aria-valuemax={progress.xpForNextLevel}
          aria-valuenow={progress.xp}
          className="bg-sage/40 h-3 overflow-hidden rounded-full"
        >
          <div className="bg-fern h-full rounded-full" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-forest/70 mt-2 text-sm">
          {progress.xp} of {progress.xpForNextLevel} to grow a little more
        </p>
      </div>
      <p className="text-forest/80 text-sm">
        <strong className="font-semibold">{progress.decorationsUnlocked}</strong> of{" "}
        {progress.decorationsTotal} decorations found
      </p>
    </Glass>
  );
}
