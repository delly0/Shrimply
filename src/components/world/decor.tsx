import { motionFor } from "./motion";
import { SketchStrokes } from "@/components/memories/SketchArt";
import type { Decoration } from "@/lib/data/types";

const GROUND = 505; // y of the substrate surface in the 1000x600 scene

const sway = "[transform-box:fill-box] origin-bottom animate-sway";

function Fern() {
  const fronds = [-62, -34, -8, 20, 48];
  return (
    <g>
      {fronds.map((deg, i) => (
        <g
          key={deg}
          transform={`rotate(${deg} 0 ${GROUND})`}
          className={sway}
          style={{ animationDelay: `${i * 0.6}s` }}
        >
          <path
            d={`M0 ${GROUND} C 4 ${GROUND - 60}, -6 ${GROUND - 110}, 2 ${GROUND - 150}`}
            fill="none"
            stroke="#667d64"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d={`M0 ${GROUND - 14} C 4 ${GROUND - 60}, -6 ${GROUND - 110}, 2 ${GROUND - 148}`}
            fill="none"
            stroke="#7c9779"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray="0.1 11"
          />
        </g>
      ))}
    </g>
  );
}

function Moss() {
  return (
    <g>
      <ellipse cx="0" cy={GROUND + 4} rx="62" ry="22" fill="#667d64" />
      <circle cx="-30" cy={GROUND - 6} r="22" fill="#7c9779" />
      <circle cx="4" cy={GROUND - 14} r="28" fill="#8aa886" />
      <circle cx="36" cy={GROUND - 4} r="20" fill="#7c9779" />
      <circle cx="-8" cy={GROUND - 22} r="12" fill="#a7b49a" fillOpacity="0.8" />
    </g>
  );
}

function Stone() {
  return (
    <g>
      <path
        d={`M-70 ${GROUND + 16} C-74 ${GROUND - 20}, -30 ${GROUND - 52}, 14 ${GROUND - 46} C 56 ${GROUND - 40}, 80 ${GROUND - 8}, 72 ${GROUND + 16} Z`}
        fill="#b9b5a4"
      />
      <path
        d={`M-70 ${GROUND + 16} C-74 ${GROUND - 20}, -30 ${GROUND - 52}, 14 ${GROUND - 46} C-20 ${GROUND - 30}, -40 ${GROUND - 4}, -34 ${GROUND + 16} Z`}
        fill="#cfcbb9"
      />
      <path
        d={`M10 ${GROUND - 40} C 40 ${GROUND - 34}, 60 ${GROUND - 14}, 58 ${GROUND + 4}`}
        fill="none"
        stroke="#9c9886"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse cx="22" cy={GROUND - 10} rx="14" ry="5" fill="#667d64" fillOpacity="0.6" />
    </g>
  );
}

function Driftwood() {
  return (
    <g fill="none" strokeLinecap="round">
      <path
        d={`M-90 ${GROUND + 6} C-60 ${GROUND - 40}, -30 ${GROUND - 20}, 0 ${GROUND - 70} S 60 ${GROUND - 150}, 96 ${GROUND - 160}`}
        stroke="#6b5645"
        strokeWidth="20"
      />
      <path
        d={`M-90 ${GROUND + 6} C-60 ${GROUND - 40}, -30 ${GROUND - 20}, 0 ${GROUND - 70} S 60 ${GROUND - 150}, 96 ${GROUND - 160}`}
        stroke="#8a7260"
        strokeWidth="6"
        strokeOpacity="0.7"
        transform="translate(-3 -3)"
      />
      <path
        d={`M10 ${GROUND - 80} C 30 ${GROUND - 100}, 50 ${GROUND - 96}, 64 ${GROUND - 112}`}
        stroke="#6b5645"
        strokeWidth="9"
      />
    </g>
  );
}

function WaterPlant() {
  const blades = [-28, -12, 0, 14, 30];
  return (
    <g>
      {blades.map((dx, i) => (
        <path
          key={dx}
          d={`M${dx} ${GROUND + 6} C ${dx - 18} ${GROUND - 90}, ${dx + 22} ${GROUND - 160}, ${dx + 6 * (i % 2 ? 1 : -1)} ${GROUND - 230 + i * 18}`}
          fill="none"
          stroke={i % 2 ? "#667d64" : "#7c9779"}
          strokeWidth="9"
          strokeLinecap="round"
          strokeOpacity="0.9"
          className={sway}
          style={{ animationDelay: `${i * 0.5}s`, animationDuration: `${5 + i}s` }}
        />
      ))}
    </g>
  );
}

function Mushroom() {
  return (
    <g>
      <rect x="-5" y={GROUND - 34} width="10" height="38" rx="5" fill="#ece6d2" />
      <path
        d={`M-26 ${GROUND - 30} C-26 ${GROUND - 66}, 26 ${GROUND - 66}, 26 ${GROUND - 30} Z`}
        fill="#b88d77"
      />
      <circle cx="-8" cy={GROUND - 46} r="3.5" fill="#ece6d2" />
      <circle cx="9" cy={GROUND - 41} r="2.6" fill="#ece6d2" />
      <g transform="translate(40 8) scale(.6)">
        <rect x="-5" y={GROUND - 34} width="10" height="38" rx="5" fill="#ece6d2" />
        <path
          d={`M-26 ${GROUND - 30} C-26 ${GROUND - 66}, 26 ${GROUND - 66}, 26 ${GROUND - 30} Z`}
          fill="#c9a58f"
        />
      </g>
    </g>
  );
}

function Pebbles() {
  return (
    <g fill="#b9b5a4">
      <ellipse cx="-40" cy={GROUND + 10} rx="16" ry="8" />
      <ellipse cx="-8" cy={GROUND + 14} rx="12" ry="6" fill="#cfcbb9" />
      <ellipse cx="22" cy={GROUND + 9} rx="18" ry="8" />
      <ellipse cx="54" cy={GROUND + 14} rx="9" ry="5" fill="#9c9886" />
    </g>
  );
}

function Lantern() {
  return (
    <g>
      <circle cx="0" cy={GROUND - 40} r="50" fill="#f3e3b8" fillOpacity="0.35" />
      <rect
        x="-16"
        y={GROUND - 62}
        width="32"
        height="52"
        rx="10"
        fill="#f3f0e4"
        fillOpacity="0.5"
        stroke="#344c3c"
        strokeWidth="2"
      />
      <path d={`M-9 ${GROUND - 62}v-10h18v10`} fill="none" stroke="#344c3c" strokeWidth="2" />
      <circle cx="0" cy={GROUND - 36} r="7" fill="#f0c97a" />
    </g>
  );
}

const SHAPES: Record<Decoration["kind"], () => React.JSX.Element> = {
  fern: Fern,
  moss: Moss,
  stone: Stone,
  driftwood: Driftwood,
  waterplant: WaterPlant,
  mushroom: Mushroom,
  pebbles: Pebbles,
  lantern: Lantern,
};

/** How far down the scene (in scene units) an item the pair placed sits: far back is higher up. */
export const depthOffset = (y: number) => -30 + 0.8 * y;

/** Where an item's tap target sits, as percentages of the terrarium. */
export function keepsakeSpot(d: Decoration): { left: number; top: number } {
  if (d.y !== undefined) return { left: d.x, top: (455 + depthOffset(d.y)) / 6 };
  return { left: d.x, top: d.layer === "back" ? 52 : 68 };
}

/** Renders one decoration. Keepsakes from photo memories are drawn larger. */
export function DecorationShape({ decoration }: { decoration: Decoration }) {
  const Shape = SHAPES[decoration.kind];
  const sketch = decoration.sketch;
  // A drawing is 100 units square; scale it up to stand about as tall as a preset.
  const base = (decoration.size === "large" ? 1 : 0.72) * (sketch ? 1.8 : 1);
  const placed = decoration.y !== undefined;
  const scale = placed ? base * (0.8 + 0.4 * (decoration.y! / 100)) : base;
  const dy = placed ? depthOffset(decoration.y!) : decoration.layer === "front" ? -16 : 0;
  const motion = motionFor(decoration, scale);
  return (
    <g
      transform={`translate(${decoration.x * 10} ${dy}) translate(0 ${GROUND}) scale(${scale}) ${
        sketch ? "translate(-50 -100)" : `translate(0 ${-GROUND})`
      }`}
      data-sketch={sketch?.kind}
      data-decoration={decoration.kind}
      data-size={decoration.size}
      data-memory={decoration.memoryId ?? undefined}
    >
      <title>{decoration.name}</title>
      {sketch ? (
        <g
          className={motion ? `sketch-${motion.kind}` : undefined}
          style={
            motion
              ? ({
                  "--l": motion.left,
                  "--r": motion.right,
                  "--dur": `${motion.duration}s`,
                  "--delay": `${motion.delay}s`,
                } as React.CSSProperties)
              : undefined
          }
        >
          <SketchStrokes sketch={sketch} />
        </g>
      ) : (
        <Shape />
      )}
    </g>
  );
}
