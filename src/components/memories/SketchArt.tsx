import type { Sketch } from "@/lib/data/types";
import { strokePath } from "@/lib/data/sketch";

/** Strokes only, no frame; place it inside any 100 by 100 SVG space. */
export function SketchStrokes({ sketch }: { sketch: Sketch }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      {sketch.strokes.map((s, i) => (
        <path key={i} d={strokePath(s.points)} stroke={s.color} strokeWidth={s.width} />
      ))}
    </g>
  );
}

/** A drawing on its own, scaled to fit its box. Decorative. */
export function SketchArt({ sketch, className }: { sketch: Sketch; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-testid="sketch-art">
      <SketchStrokes sketch={sketch} />
    </svg>
  );
}
