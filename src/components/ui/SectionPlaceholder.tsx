import { SECTIONS } from "@/lib/sections";
import type { SectionKey } from "@/lib/data/types";
import { Shrimp } from "@/components/world/Shrimp";
import { SectionIcon } from "@/components/ui/SectionIcon";

/** Shown by sections that arrive in later milestones. */
export function SectionPlaceholder({ section }: { section: SectionKey }) {
  const meta = SECTIONS.find((s) => s.key === section)!;
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 pt-12 text-center md:pt-24">
      <SectionIcon name={section} className="text-fern h-9 w-9" />
      <h1 className="text-4xl font-medium">{meta.label}</h1>
      <p className="text-forest/80">{meta.description}</p>
      <Shrimp mood="curious" className="animate-drift h-20 w-32" />
      <p className="font-hand text-fern text-2xl">
        Still growing — the shrimp is having a look around.
      </p>
    </div>
  );
}
