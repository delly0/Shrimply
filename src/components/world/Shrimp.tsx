import { useId } from "react";
import { shrimpPalette } from "@/lib/data/terrariums";
import type { ShrimpColor } from "@/lib/data/types";

export type ShrimpMood = "idle" | "happy" | "sleepy" | "curious";

interface ShrimpProps {
  mood?: ShrimpMood;
  /** The shrimp faces right by default; set to face left. */
  facing?: "right" | "left";
  className?: string;
  /** Gentle leg and feeler motion. Respects reduced-motion via global CSS. */
  animated?: boolean;
  title?: string;
  /** Which colour this shrimp is. Coral unless chosen. */
  color?: ShrimpColor;
}

/**
 * The little shrimp: a translucent coral body, curled tail fan, long feelers
 * and a bright dot of an eye. Drawn as layered SVG so it scales from a 24px
 * icon up to a hero illustration. Decorative unless `title` is passed.
 */
export function Shrimp({
  mood = "idle",
  facing = "right",
  className,
  animated = true,
  title,
  color = "coral",
}: ShrimpProps) {
  const pal = shrimpPalette(color);
  const uid = useId().replace(/:/g, "");
  const body = `body-${uid}`;
  const shine = `shine-${uid}`;

  return (
    <svg
      viewBox="0 0 96 60"
      className={className}
      style={facing === "left" ? { transform: "scaleX(-1)" } : undefined}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={body} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.light} />
          <stop offset="0.55" stopColor={pal.mid} />
          <stop offset="1" stopColor={pal.dark} />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* feelers */}
      <g
        fill="none"
        stroke={pal.dark}
        strokeWidth="1.1"
        strokeLinecap="round"
        className={animated ? "animate-sway origin-[74px_22px]" : undefined}
      >
        <path d="M74 22c6-9 13-12 20-12" />
        <path d="M75 24c7-5 12-5 19-2" />
      </g>

      {/* legs */}
      <g stroke={pal.dark} strokeWidth="1.2" strokeLinecap="round">
        {[30, 38, 46, 54, 62].map((x, i) => (
          <path
            key={x}
            d={`M${x} 40l${i % 2 ? -2 : 2} 7`}
            className={animated ? "animate-sway" : undefined}
            style={{ transformOrigin: `${x}px 40px`, animationDelay: `${i * 0.35}s` }}
          />
        ))}
      </g>

      {/* tail fan */}
      <g fill={pal.mid} fillOpacity="0.9" stroke={pal.dark} strokeWidth="0.8">
        <path d="M14 38c-5 0-10-2-12-7 6-1 11 1 15 5z" />
        <path d="M15 41c-5 3-9 6-9 12 6-1 11-4 14-9z" />
        <path d="M17 38c-3 4-3 9-1 13 4-2 6-6 6-10z" />
      </g>

      {/* body: a curved, segmented crescent */}
      <path
        d="M14 36C14 20 28 10 46 10c14 0 26 6 28 16 1 5-2 10-8 11-6 1-9-4-16-4-9 0-14 6-20 8-6 2-10 0-10-5z"
        fill={`url(#${body})`}
        fillOpacity="0.93"
        stroke={pal.dark}
        strokeWidth="1"
      />
      {/* segments */}
      <g fill="none" stroke={pal.dark} strokeOpacity="0.55" strokeWidth="1" strokeLinecap="round">
        <path d="M26 16c3 6 3 14 0 20" />
        <path d="M34 12c3 7 3 15 0 21" />
        <path d="M43 10.5c3 7 3 14 0 19" />
        <path d="M52 11c3 6 3 12 0 16" />
      </g>
      {/* glassy highlight */}
      <path
        d="M26 17c8-6 24-7 38-2"
        fill="none"
        stroke={`url(#${shine})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* head: rostrum + eye */}
      <path
        d="M70 24l11-2-9 7z"
        fill={pal.mid}
        stroke={pal.dark}
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
      <Eye mood={mood} />
      {(mood === "happy" || mood === "curious") && (
        <circle cx="66" cy="29" r="2.6" fill="#e07a7a" fillOpacity="0.35" />
      )}
    </svg>
  );
}

function Eye({ mood }: { mood: ShrimpMood }) {
  if (mood === "sleepy") {
    return (
      <path
        d="M62 22q3 3 6 0"
        fill="none"
        stroke="#344c3c"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    );
  }
  if (mood === "happy") {
    return (
      <path
        d="M62 24q3-4 6 0"
        fill="none"
        stroke="#344c3c"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    );
  }
  return (
    <g>
      <circle cx="65" cy="22" r="3.4" fill="#344c3c" />
      <circle cx={mood === "curious" ? 66.3 : 64} cy="20.8" r="1.1" fill="#fff" />
    </g>
  );
}
