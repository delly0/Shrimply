import type { SectionKey } from "@/lib/data/types";

/** Small line icons drawn to match the botanical feel; decorative only. */
export function SectionIcon({ name, className }: { name: SectionKey; className?: string }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
  switch (name) {
    case "world": // terrarium jar
      return (
        <svg {...common}>
          <path d="M8 3h8M9 3v2.5C6.5 7 5 9 5 12v6a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-6c0-3-1.5-5-4-6.5V3" />
          <path d="M9 17c1-3 2-4 3-6 1 2 2 3 3 6" />
        </svg>
      );
    case "adventures": // compass
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m15.5 8.5-2 5-5 2 2-5z" />
        </svg>
      );
    case "memories": // pressed flower / polaroid
      return (
        <svg {...common}>
          <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
          <circle cx="12" cy="10.5" r="2.5" />
          <path d="M8 17c1.5-1.5 6.5-1.5 8 0" />
        </svg>
      );
    case "quests": // leaf with spark
      return (
        <svg {...common}>
          <path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z" />
          <path d="M5 19c3-4 6-7 10-9" />
        </svg>
      );
    case "notes": // envelope
      return (
        <svg {...common}>
          <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
          <path d="m4 7.5 8 6 8-6" />
        </svg>
      );
    case "collections": // stacked pebbles
      return (
        <svg {...common}>
          <ellipse cx="12" cy="17" rx="7" ry="3.5" />
          <ellipse cx="12" cy="11.5" rx="4.5" ry="2.5" />
          <ellipse cx="12" cy="7" rx="2.5" ry="1.5" />
        </svg>
      );
  }
}
