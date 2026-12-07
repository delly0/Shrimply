import type { ArtKey } from "@/lib/data/types";

const BG: Record<ArtKey, string> = {
  fern: "#b7c9b1",
  shell: "#ead3c6",
  mug: "#d6d9c3",
  moon: "#344c3c",
  jar: "#cfdcc9",
  leaf: "#a7b49a",
  pot: "#ecd9cc",
  sun: "#f0dfc2",
};

export const ART_LABELS: Record<ArtKey, string> = {
  fern: "Fern",
  shell: "Shell",
  mug: "Mug",
  moon: "Moon",
  jar: "Jar",
  leaf: "Leaf",
  pot: "Plant pot",
  sun: "Sunrise",
};

const ink = "#344c3c";
const fern = "#667d64";
const terra = "#b88d77";

function Motif({ art }: { art: ArtKey }) {
  switch (art) {
    case "fern":
      return (
        <g fill="none" strokeLinecap="round">
          <path d="M100 135 C 104 100, 94 70, 104 30" stroke={fern} strokeWidth="3" />
          <path
            d="M100 125 C 104 100, 94 70, 103 36"
            stroke="#7c9779"
            strokeWidth="26"
            strokeDasharray="0.1 9"
          />
          <path d="M70 135 C 68 110, 76 90, 88 70" stroke={fern} strokeWidth="2.5" />
          <path
            d="M70 128 C 70 110, 77 92, 87 74"
            stroke="#7c9779"
            strokeWidth="18"
            strokeDasharray="0.1 8"
          />
        </g>
      );
    case "shell":
      return (
        <g>
          <path
            d="M100 118 C 60 112, 52 62, 100 38 C 148 62, 140 112, 100 118Z"
            fill={terra}
            fillOpacity="0.55"
            stroke={ink}
            strokeWidth="2"
          />
          <g fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.7">
            <path d="M100 118 L 100 42" />
            <path d="M100 118 L 74 54" />
            <path d="M100 118 L 126 54" />
            <path d="M100 118 L 62 80" />
            <path d="M100 118 L 138 80" />
          </g>
        </g>
      );
    case "mug":
      return (
        <g>
          <path
            d="M72 62 h60 v44 a14 14 0 0 1 -14 14 h-32 a14 14 0 0 1 -14 -14z"
            fill="#f3f0e4"
            stroke={ink}
            strokeWidth="2.4"
          />
          <path d="M132 76 h8 a12 12 0 0 1 0 24 h-8" fill="none" stroke={ink} strokeWidth="2.4" />
          <g fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.55">
            <path d="M88 52 c-6 -8 6 -12 0 -20" />
            <path d="M104 52 c-6 -8 6 -12 0 -20" />
            <path d="M120 52 c-6 -8 6 -12 0 -20" />
          </g>
        </g>
      );
    case "moon":
      return (
        <g>
          <path d="M120 40 a40 40 0 1 0 22 70 a32 32 0 0 1 -22 -70z" fill="#f3e3b8" />
          <g fill="#f3f0e4">
            <circle cx="52" cy="46" r="2.2" />
            <circle cx="80" cy="30" r="1.6" />
            <circle cx="150" cy="40" r="2" />
            <circle cx="160" cy="92" r="1.6" />
            <circle cx="46" cy="100" r="1.8" />
          </g>
        </g>
      );
    case "jar":
      return (
        <g>
          <path
            d="M82 36 h36 M86 36 v10 c-16 8 -24 20 -24 38 v26 a14 14 0 0 0 14 14 h48 a14 14 0 0 0 14 -14 v-26 c0 -18 -8 -30 -24 -38 v-10"
            fill="#f3f0e4"
            fillOpacity="0.55"
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M100 124 c0 -22 -2 -30 -10 -42 M100 124 c0 -20 4 -28 14 -38"
            fill="none"
            stroke={fern}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <ellipse cx="100" cy="126" rx="22" ry="5" fill="#6b5645" fillOpacity="0.6" />
        </g>
      );
    case "leaf":
      return (
        <g>
          <path
            d="M58 118 C 56 62, 100 30, 148 32 C 150 82, 112 122, 58 118Z"
            fill={fern}
            fillOpacity="0.75"
            stroke={ink}
            strokeWidth="2"
          />
          <path
            d="M58 118 C 84 92, 108 70, 138 44"
            fill="none"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
            strokeOpacity="0.7"
          />
          <g fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.45">
            <path d="M82 96 l-4 -20 M102 78 l-2 -22 M120 62 l4 -16" />
          </g>
        </g>
      );
    case "pot":
      return (
        <g>
          <path
            d="M74 88 h52 l-6 36 h-40z"
            fill={terra}
            stroke={ink}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect
            x="70"
            y="80"
            width="60"
            height="12"
            rx="4"
            fill="#c9a58f"
            stroke={ink}
            strokeWidth="2.4"
          />
          <path
            d="M100 80 c0 -18 -2 -26 -12 -34 M100 80 c0 -16 4 -24 16 -30"
            fill="none"
            stroke={fern}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <ellipse cx="86" cy="44" rx="10" ry="5" transform="rotate(-30 86 44)" fill={fern} />
          <ellipse cx="116" cy="48" rx="10" ry="5" transform="rotate(30 116 48)" fill={fern} />
        </g>
      );
    case "sun":
      return (
        <g>
          <circle cx="100" cy="86" r="26" fill="#e9b97a" />
          <g stroke="#e9b97a" strokeWidth="3" strokeLinecap="round">
            <path d="M100 42 v-10 M66 56 l-8 -8 M134 56 l8 -8 M54 86 h-12 M146 86 h12" />
          </g>
          <path
            d="M0 112 C 40 96, 80 104, 100 106 C 130 108, 170 94, 200 108 V150 H0Z"
            fill={fern}
            fillOpacity="0.8"
          />
        </g>
      );
  }
}

/** A small botanical illustration on a soft tinted background. Decorative. */
export function MemoryArt({ art, className }: { art: ArtKey; className?: string }) {
  return (
    <svg
      viewBox="0 0 200 150"
      className={className}
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="200" height="150" fill={BG[art]} />
      <Motif art={art} />
    </svg>
  );
}
