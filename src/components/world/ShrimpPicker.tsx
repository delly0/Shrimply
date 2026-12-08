"use client";

import type { ShrimpColor } from "@/lib/data/types";
import { SHRIMP_COLORS } from "@/lib/data/terrariums";

/** A row of colour swatches. Pick one for your shrimp. */
export function ShrimpPicker({
  value,
  onChange,
  label,
}: {
  value: ShrimpColor;
  onChange: (c: ShrimpColor) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {SHRIMP_COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          role="radio"
          aria-checked={value === c.key}
          aria-label={c.label}
          title={c.label}
          onClick={() => onChange(c.key)}
          className={`size-8 rounded-full border-2 transition ${
            value === c.key ? "border-forest scale-110" : "border-white/70 hover:scale-105"
          }`}
          style={{ background: `linear-gradient(160deg, ${c.light}, ${c.dark})` }}
        />
      ))}
    </div>
  );
}

/** A little pair of dots showing which colours the two shrimp were. */
export function ShrimpDots({ mine, partner }: { mine: ShrimpColor; partner: ShrimpColor }) {
  const dot = (k: ShrimpColor) => {
    const c = SHRIMP_COLORS.find((x) => x.key === k) ?? SHRIMP_COLORS[0];
    return (
      <span
        className="inline-block size-4 rounded-full border border-white/70"
        style={{ background: `linear-gradient(160deg, ${c.light}, ${c.dark})` }}
      />
    );
  };
  return (
    <span className="inline-flex gap-1" aria-hidden="true">
      {dot(mine)}
      {dot(partner)}
    </span>
  );
}
