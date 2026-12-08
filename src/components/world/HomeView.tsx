"use client";

import Link from "next/link";
import type { ActivityItem, Placement, SectionSummary, World } from "@/lib/data";
import { useToast } from "@/components/ui/Toast";
import { useRepoQuery, useRepository } from "@/lib/data/client";
import { SECTIONS } from "@/lib/sections";
import { formatDay } from "@/lib/format";
import { AccountCard } from "@/components/auth/AccountCard";
import { Terrarium } from "@/components/world/Terrarium";
import { TankCard } from "@/components/world/TankCard";
import { KeepsakesCard } from "@/components/world/KeepsakesCard";
import { Glass } from "@/components/ui/Glass";
import { SectionIcon } from "@/components/ui/SectionIcon";

interface Props {
  initialWorld: World;
  initialSummaries: SectionSummary[];
  initialActivity: ActivityItem[];
}

/**
 * Server renders the sample data for a fast first paint; once in the browser it
 * switches to the live store, so completing an adventure grows the world here.
 */
export function HomeView({ initialWorld, initialSummaries, initialActivity }: Props) {
  const repo = useRepository();
  const { data: world = initialWorld } = useRepoQuery((r) => r.getWorld(), initialWorld);
  const { data: summaries = initialSummaries } = useRepoQuery(
    (r) => r.getSectionSummaries(),
    initialSummaries,
  );
  const { data: activity = initialActivity } = useRepoQuery(
    (r) => r.getRecentActivity(3),
    initialActivity,
  );

  const toast = useToast();
  const move = async (memoryId: string, placement: Placement | null) => {
    try {
      await repo.moveKeepsake(memoryId, placement);
    } catch {
      toast({ title: "Couldn't move that one", body: "Nothing changed. Try again in a moment." });
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-4xl font-medium md:text-5xl">{world.name}</h1>
          <p className="font-hand text-fern mt-1 text-2xl">{world.tagline}</p>
        </div>
        {repo.mode === "local" && (
          <span
            className="border-terracotta/40 bg-terracotta/15 text-bark rounded-full border px-3 py-1 text-xs tracking-wide"
            data-testid="storage-badge"
          >
            Saved on this device only
          </span>
        )}
      </header>

      <Terrarium world={world} onMove={move} />

      <div className="grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col gap-5">
          <KeepsakesCard progress={world.progress} />
          <TankCard tank={world.terrarium} />
        </div>
        <Glass as="section">
          <h2 className="mb-3 text-lg">Lately, in the world</h2>
          {activity.length === 0 && (
            <p className="text-forest/70 text-sm">
              Nothing yet. The first memory you keep will show up here.
            </p>
          )}
          <ul className="flex flex-col gap-3">
            {activity.map((a) => (
              <li key={a.id} className="flex items-start gap-3 text-sm">
                <SectionIcon name={a.section} className="text-fern mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex-1">{a.text}</span>
                <time dateTime={a.at} className="font-hand text-bark shrink-0 text-lg leading-none">
                  {formatDay(a.at)}
                </time>
              </li>
            ))}
          </ul>
        </Glass>
      </div>

      <AccountCard />

      <section aria-labelledby="wander">
        <h2 id="wander" className="mb-3 text-lg">
          Wander about
        </h2>
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {summaries.map((s) => {
            const meta = SECTIONS.find((m) => m.key === s.key)!;
            return (
              <li key={s.key}>
                <Link
                  href={meta.href}
                  className="bg-sage/30 hover:bg-water/60 flex h-full flex-col gap-2 rounded-[1.5rem] border border-white/50 p-4 transition hover:-translate-y-0.5"
                >
                  <SectionIcon name={s.key} className="text-fern h-6 w-6" />
                  <span className="font-serif text-lg leading-tight">{meta.label}</span>
                  <span className="text-forest/70 text-xs">{s.blurb}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
