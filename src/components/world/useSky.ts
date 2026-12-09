"use client";

import { useEffect, useState } from "react";
import { hemisphereFor, phaseFor, seasonFor, type DayPhase } from "@/lib/data/sky";
import type { Season } from "@/lib/data/types";

export interface Sky {
  season: Season;
  phase: DayPhase;
}

/**
 * The season and light outside, read from this device's clock after the page has loaded
 * (so the first render is identical everywhere). A closed terrarium stays as it was the day
 * it was closed, in daylight.
 */
export function useSky(fallback: Season, closedAt: string | null): Sky {
  const [sky, setSky] = useState<Sky>({ season: fallback, phase: "day" });

  useEffect(() => {
    const hemisphere = hemisphereFor(Intl.DateTimeFormat().resolvedOptions().timeZone);
    const read = () => {
      if (closedAt)
        return { season: seasonFor(new Date(closedAt), hemisphere), phase: "day" as const };
      const now = new Date();
      return { season: seasonFor(now, hemisphere), phase: phaseFor(now.getHours()) };
    };
    const apply = () =>
      setSky((prev) => {
        const next = read();
        return prev.season === next.season && prev.phase === next.phase ? prev : next;
      });
    apply();
    const timer = closedAt ? undefined : window.setInterval(apply, 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [closedAt]);

  return sky;
}
