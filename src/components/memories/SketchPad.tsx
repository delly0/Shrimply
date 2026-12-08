"use client";

import { useRef, useState, type PointerEvent } from "react";
import type { Sketch, SketchKind, SketchStroke } from "@/lib/data/types";
import { ValidationError } from "@/lib/data";
import {
  SKETCH_COLORS,
  SKETCH_KINDS,
  SKETCH_SIZE,
  SKETCH_WIDTHS,
  simplifyPoints,
  validateSketch,
} from "@/lib/data/sketch";
import { btnGhost, btnPrimary } from "@/components/ui/styles";
import { SketchStrokes } from "./SketchArt";

interface Props {
  initial: Sketch | null;
  onDone: (sketch: Sketch) => void;
  onCancel: () => void;
}

/** A small square to draw a keepsake on, with a few colours and brushes. */
export function SketchPad({ initial, onDone, onCancel }: Props) {
  const [kind, setKind] = useState<SketchKind>(initial?.kind ?? "item");
  const [strokes, setStrokes] = useState<SketchStroke[]>(initial?.strokes ?? []);
  const [color, setColor] = useState(SKETCH_COLORS[0].value);
  const [width, setWidth] = useState(SKETCH_WIDTHS[1].value);
  const [live, setLive] = useState<SketchStroke | null>(null);
  const [error, setError] = useState<string | null>(null);
  const surface = useRef<SVGSVGElement>(null);

  const at = (e: PointerEvent): [number, number] => {
    const r = surface.current!.getBoundingClientRect();
    const clamp = (n: number) => Math.min(SKETCH_SIZE, Math.max(0, n));
    return [
      clamp(((e.clientX - r.left) / r.width) * SKETCH_SIZE),
      clamp(((e.clientY - r.top) / r.height) * SKETCH_SIZE),
    ];
  };

  const finish = () => {
    if (!live) return;
    setStrokes((all) => [...all, { ...live, points: simplifyPoints(live.points) }]);
    setLive(null);
    setError(null);
  };

  const done = () => {
    try {
      const sketch = validateSketch({ kind, strokes });
      if (sketch) onDone(sketch);
    } catch (e) {
      setError(
        e instanceof ValidationError
          ? (e.errors.sketch ?? "Check the drawing")
          : "Couldn't use that",
      );
    }
  };

  return (
    <div className="flex flex-col gap-3" data-testid="sketch-pad">
      <svg
        ref={surface}
        viewBox={`0 0 ${SKETCH_SIZE} ${SKETCH_SIZE}`}
        role="img"
        aria-label="Drawing area. Draw with a mouse, finger or pen."
        data-testid="sketch-canvas"
        className="border-forest/20 bg-ivory/80 aspect-square w-full max-w-72 touch-none self-center rounded-2xl border"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setLive({ color, width, points: [at(e)] });
        }}
        onPointerMove={(e) => {
          if (!live) return;
          setLive({ ...live, points: [...live.points, at(e)] });
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
      >
        {/* a quiet ground line to draw up from */}
        <line
          x1="6"
          x2="94"
          y1="96"
          y2="96"
          stroke="#6b5645"
          strokeOpacity="0.25"
          strokeDasharray="2 3"
        />
        <SketchStrokes sketch={{ kind, strokes: live ? [...strokes, live] : strokes }} />
      </svg>

      <div role="radiogroup" aria-label="Colour" className="flex flex-wrap justify-center gap-2">
        {SKETCH_COLORS.map((c) => (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={color === c.value}
            aria-label={c.label}
            title={c.label}
            onClick={() => setColor(c.value)}
            className={`size-7 rounded-full border-2 transition ${
              color === c.value ? "border-forest scale-110" : "border-white/70"
            }`}
            style={{ background: c.value }}
          />
        ))}
      </div>

      <div role="radiogroup" aria-label="Brush" className="flex justify-center gap-2">
        {SKETCH_WIDTHS.map((w) => (
          <button
            key={w.value}
            type="button"
            role="radio"
            aria-checked={width === w.value}
            onClick={() => setWidth(w.value)}
            className={`rounded-full border px-3 py-1 text-sm ${
              width === w.value ? "border-forest bg-water/60" : "border-forest/20"
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-medium">What is it?</legend>
        <div className="flex flex-wrap gap-2">
          {SKETCH_KINDS.map((k) => (
            <label
              key={k.kind}
              className={`cursor-pointer rounded-full border px-3 py-1 text-sm ${
                kind === k.kind ? "border-forest bg-water/60" : "border-forest/20"
              }`}
            >
              <input
                type="radio"
                name="sketch-kind"
                className="sr-only"
                checked={kind === k.kind}
                onChange={() => setKind(k.kind)}
              />
              {k.label} <span className="text-forest/60">· {k.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="text-bark text-sm font-medium">
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            className={btnGhost}
            disabled={strokes.length === 0}
            onClick={() => setStrokes((s) => s.slice(0, -1))}
          >
            Undo
          </button>
          <button
            type="button"
            className={btnGhost}
            disabled={strokes.length === 0}
            onClick={() => setStrokes([])}
          >
            Clear
          </button>
        </div>
        <div className="flex gap-2">
          <button type="button" className={btnGhost} onClick={onCancel}>
            Never mind
          </button>
          <button type="button" className={btnPrimary} onClick={done}>
            Use this drawing
          </button>
        </div>
      </div>
    </div>
  );
}
