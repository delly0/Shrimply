"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { Terrarium as Tank, World } from "@/lib/data/types";
import { useRepoQuery, useRepository } from "@/lib/data/client";
import { terrariumLabel } from "@/lib/data/terrariums";
import { formatDay } from "@/lib/format";
import { Glass } from "@/components/ui/Glass";
import { btnGhost } from "@/components/ui/styles";
import { Terrarium } from "./Terrarium";
import { ShrimpDots } from "./ShrimpPicker";

const span = (t: Tank) =>
  t.closedAt
    ? `${formatDay(t.startedAt)} to ${formatDay(t.closedAt)}`
    : `Since ${formatDay(t.startedAt)}`;

/** Every terrarium you've kept: closed ones as they were, and the one you're filling now. */
export function ShelfView() {
  const params = useSearchParams();
  const router = useRouter();
  const picked = params.get("tank");
  const { data: tanks } = useRepoQuery((r) => r.listTerrariums());

  if (picked) return <TankView key={picked} id={picked} />;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <header>
        <h1 className="text-3xl font-medium md:text-4xl">Our shelf</h1>
        <p className="font-hand text-fern text-xl">Every terrarium we&apos;ve filled.</p>
      </header>
      {!tanks && <p className="text-forest/70">Dusting the shelf…</p>}
      <ul className="grid gap-4 sm:grid-cols-2">
        {tanks?.map((t) => (
          <li key={t.id}>
            <Glass as="article" className="flex h-full flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg">{terrariumLabel(t)}</h2>
                <ShrimpDots mine={t.shrimp.mine} partner={t.shrimp.partner} />
              </div>
              <p className="text-forest/70 text-sm">
                {span(t)} · {t.memoryCount} {t.memoryCount === 1 ? "keepsake" : "keepsakes"}
              </p>
              {t.closedAt ? (
                <button
                  type="button"
                  className={`${btnGhost} self-start`}
                  onClick={() => router.push(`/shelf?tank=${t.id}`)}
                >
                  Look inside
                </button>
              ) : (
                <Link href="/" className={`${btnGhost} self-start`}>
                  Filling now
                </Link>
              )}
            </Glass>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TankView({ id }: { id: string }) {
  const repo = useRepository();
  const { data: world, error } = useRepoQuery<World>((r) => r.getWorld(id));
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <div>
        <Link href="/shelf" className="text-forest/70 text-sm underline">
          Back to the shelf
        </Link>
      </div>
      {error && <p className="text-bark">That terrarium isn&apos;t on your shelf.</p>}
      {world && (
        <>
          <header>
            <h1 className="text-3xl font-medium">{terrariumLabel(world.terrarium)}</h1>
            <p className="font-hand text-fern text-xl">
              {span(world.terrarium)} · {world.terrarium.memoryCount}{" "}
              {world.terrarium.memoryCount === 1 ? "keepsake" : "keepsakes"}
            </p>
          </header>
          <Terrarium
            world={world}
            onMove={async (id, p) => {
              await repo.moveKeepsake(id, p);
            }}
          />
        </>
      )}
    </div>
  );
}
