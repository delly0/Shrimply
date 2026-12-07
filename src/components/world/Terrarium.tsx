"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import type { Season, World } from "@/lib/data/types";
import { Shrimp, type ShrimpMood } from "./Shrimp";
import { DecorationShape } from "./decor";

const SEASON_TINT: Record<Season, string> = {
  spring: "rgba(183,201,177,0.18)",
  summer: "rgba(243,240,228,0.10)",
  autumn: "rgba(184,141,119,0.14)",
  winter: "rgba(141,154,142,0.20)",
};

// Fixed values, so server and client render identically (no hydration drift).
const BUBBLES = [
  { x: 14, size: 7, delay: 0 },
  { x: 33, size: 5, delay: 3 },
  { x: 57, size: 9, delay: 6 },
  { x: 74, size: 6, delay: 1.5 },
  { x: 90, size: 5, delay: 8 },
];
const MOTES = [
  { x: 20, y: 30, delay: 0 },
  { x: 46, y: 18, delay: 2 },
  { x: 68, y: 44, delay: 4 },
  { x: 84, y: 24, delay: 1 },
  { x: 30, y: 52, delay: 5 },
];
const LEAVES = [
  { x: 24, delay: 0 },
  { x: 58, delay: 6 },
  { x: 80, delay: 11 },
];

type Target = { x: number; y: number; duration: number; hiding: boolean };

export function Terrarium({ world }: { world: World }) {
  const reduced = useReducedMotion();
  const [target, setTarget] = useState<Target>({ x: 34, y: 38, duration: 0, hiding: false });
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [greeting, setGreeting] = useState(false);
  const posRef = useRef({ x: 34, y: 38 });

  // Front-layer items are where the shrimp likes to tuck itself away.
  const hideSpots = world.decorations.filter((d) => d.layer === "front");
  const hideKey = hideSpots.map((d) => d.id).join(",");

  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      const hide = hideSpots.length > 0 && Math.random() < 0.28;
      const spot = hideSpots[Math.floor(Math.random() * hideSpots.length)];
      const next = hide
        ? { x: spot.x - 6, y: 66 }
        : { x: 6 + Math.random() * 74, y: 18 + Math.random() * 42 };
      const dist = Math.hypot(next.x - posRef.current.x, (next.y - posRef.current.y) * 1.4);
      const duration = 3.5 + dist / 7;
      setFacing(next.x >= posRef.current.x ? "right" : "left");
      posRef.current = next;
      setTarget({ ...next, duration, hiding: hide });
      timer = setTimeout(step, duration * 1000 + (hide ? 5000 : 700 + Math.random() * 1800));
    };
    timer = setTimeout(step, 1200);
    return () => clearTimeout(timer);
    // hideSpots derives from world; re-running on every render would restart the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, hideKey]);

  useEffect(() => {
    if (!greeting) return;
    const t = setTimeout(() => setGreeting(false), 1800);
    return () => clearTimeout(t);
  }, [greeting]);

  const mood: ShrimpMood = greeting ? "happy" : target.hiding ? "sleepy" : "idle";
  const back = world.decorations.filter((d) => d.layer !== "front");
  const front = world.decorations.filter((d) => d.layer === "front");

  return (
    <div
      className="shadow-glass relative aspect-[4/3] w-full overflow-hidden rounded-[2.25rem] border border-white/50 sm:aspect-[5/3]"
      data-testid="terrarium"
      data-season={world.season}
    >
      {/* water + back scenery */}
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#dfe7d2" />
            <stop offset="0.45" stopColor="#b7c9b1" />
            <stop offset="1" stopColor="#8fa98f" />
          </linearGradient>
          <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a39a84" />
            <stop offset="1" stopColor="#6b5645" />
          </linearGradient>
          <radialGradient id="light" cx="0.2" cy="0" r="0.9">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1000" height="600" fill="url(#water)" />
        <rect width="1000" height="600" fill="url(#light)" />
        {/* surface ripples */}
        <g fill="none" stroke="#fff" strokeOpacity="0.5" strokeLinecap="round">
          <path d="M60 46q40-10 80 0t80 0 80 0 80 0" strokeWidth="2" />
          <path d="M520 70q30-8 60 0t60 0 60 0" strokeWidth="1.5" />
          <path d="M240 86q30-7 60 0t60 0" strokeWidth="1.2" />
        </g>
        {back.map((d) => (
          <DecorationShape key={d.id} decoration={d} />
        ))}
        {/* substrate */}
        <path
          d="M0 510 C 120 494, 220 520, 340 506 S 560 494, 680 508 S 880 520, 1000 500 V600 H0Z"
          fill="url(#ground)"
        />
        <g fill="#cfc7b0" fillOpacity="0.55">
          {[60, 150, 240, 330, 430, 520, 610, 700, 790, 880, 950].map((x, i) => (
            <ellipse key={x} cx={x} cy={540 + (i % 3) * 18} rx={7 + (i % 2) * 3} ry="4" />
          ))}
        </g>
      </svg>

      {/* particles */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {BUBBLES.map((b) => (
          <span
            key={b.x}
            className="animate-rise absolute bottom-[14%] rounded-full border border-white/70 bg-white/20"
            style={{
              left: `${b.x}%`,
              width: b.size,
              height: b.size,
              animationDelay: `${b.delay}s`,
            }}
          />
        ))}
        {MOTES.map((m) => (
          <span
            key={`${m.x}-${m.y}`}
            className="animate-drift bg-ivory/80 absolute size-1 rounded-full"
            style={{ left: `${m.x}%`, top: `${m.y}%`, animationDelay: `${m.delay}s` }}
          />
        ))}
        {world.season === "autumn" &&
          LEAVES.map((l) => (
            <span
              key={l.x}
              className="animate-fall bg-terracotta/80 absolute top-0 h-2.5 w-4 rounded-[100%_0]"
              style={{ left: `${l.x}%`, animationDelay: `${l.delay}s` }}
            />
          ))}
      </div>

      {/* the little shrimp */}
      <motion.div
        className="absolute w-[13%]"
        style={{ left: `${target.x}%`, top: `${target.y}%` }}
        animate={{ left: `${target.x}%`, top: `${target.y}%`, scale: target.hiding ? 0.85 : 1 }}
        transition={{ duration: target.duration, ease: "easeInOut" }}
      >
        <motion.div
          animate={reduced ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          className="relative"
        >
          <button
            type="button"
            onClick={() => setGreeting(true)}
            aria-label="Say hello to the little shrimp"
            className="block w-full cursor-pointer rounded-full"
            data-testid="shrimp"
            data-mood={mood}
          >
            <Shrimp
              mood={mood}
              facing={facing}
              className="w-full drop-shadow-[0_6px_6px_rgba(52,76,60,0.25)]"
            />
          </button>
          {greeting && (
            <span
              role="status"
              className="font-hand text-forest absolute -top-7 left-1/2 -translate-x-1/2 text-xl whitespace-nowrap"
            >
              hello!
            </span>
          )}
        </motion.div>
      </motion.div>

      {/* front scenery + glass */}
      <svg
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {front.map((d) => (
          <DecorationShape key={d.id} decoration={d} />
        ))}
        {/* substrate lip, drawn over front items so they look planted */}
        <path
          d="M0 510 C 120 494, 220 520, 340 506 S 560 494, 680 508 S 880 520, 1000 500 V600 H0Z"
          fill="url(#ground)"
        />
        <rect width="1000" height="600" fill={SEASON_TINT[world.season]} />
        <path
          d="M70 60 C 56 160, 56 300, 70 430"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.45"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M100 60 C 92 120, 92 190, 98 250"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.3"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path d="M0 0H1000L0 380Z" fill="#fff" fillOpacity="0.07" />
      </svg>

      {/* keepsakes: each one opens the memory it stands for */}
      <ul>
        {world.decorations
          .filter((d) => d.memoryId)
          .map((d) => (
            <li
              key={d.id}
              className="absolute -translate-x-1/2"
              style={{ left: `${d.x}%`, top: d.layer === "back" ? "52%" : "68%" }}
            >
              <Link
                href={`/memories?open=${d.memoryId}`}
                aria-label={`Open memory: ${d.name}`}
                data-testid="keepsake"
                className="block size-10 rounded-full focus-visible:outline-2 sm:size-12"
              />
            </li>
          ))}
      </ul>

      {/* hotspots: real links, so keyboard and screen readers get them too */}
      <ul>
        {world.hotspots.map((h) => (
          <li
            key={h.id}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${h.x}%`, top: `${h.y}%` }}
          >
            <Link
              href={`/${h.section}`}
              className="group flex flex-col items-center gap-1 p-2"
              data-testid={`hotspot-${h.section}`}
            >
              <span className="animate-pulse-soft border-ivory bg-ivory/60 size-4 rounded-full border-2 transition-transform group-hover:scale-125 group-focus-visible:scale-125" />
              <span className="bg-ivory/85 font-hand text-forest rounded-full px-2 py-0 text-sm leading-tight shadow-sm sm:px-2.5 sm:py-0.5 sm:text-lg">
                {h.label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
