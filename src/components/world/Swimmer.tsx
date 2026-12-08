"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Decoration, ShrimpColor } from "@/lib/data/types";
import { Shrimp, type ShrimpMood } from "./Shrimp";

type Target = { x: number; y: number; duration: number; hiding: boolean };

interface Props {
  color: ShrimpColor;
  /** Front-layer items are where a shrimp likes to tuck itself away. */
  hideSpots: Decoration[];
  start: { x: number; y: number };
  testId: string;
  label: string;
  /** Lets two shrimp wander out of step. */
  offset?: number;
}

/** One shrimp, swimming about the tank on its own. */
export function Swimmer({ color, hideSpots, start, testId, label, offset = 0 }: Props) {
  const reduced = useReducedMotion();
  const [target, setTarget] = useState<Target>({ ...start, duration: 0, hiding: false });
  const [facing, setFacing] = useState<"left" | "right">("right");
  const [greeting, setGreeting] = useState(false);
  const posRef = useRef({ ...start });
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
    timer = setTimeout(step, 1200 + offset);
    return () => clearTimeout(timer);
    // hideSpots derives from the world; re-running on every render would restart the loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, hideKey, offset]);

  useEffect(() => {
    if (!greeting) return;
    const t = setTimeout(() => setGreeting(false), 1800);
    return () => clearTimeout(t);
  }, [greeting]);

  const mood: ShrimpMood = greeting ? "happy" : target.hiding ? "sleepy" : "idle";

  return (
    <motion.div
      className="absolute w-[13%]"
      style={{ left: `${target.x}%`, top: `${target.y}%` }}
      animate={{ left: `${target.x}%`, top: `${target.y}%`, scale: target.hiding ? 0.85 : 1 }}
      transition={{ duration: target.duration, ease: "easeInOut" }}
    >
      <motion.div
        animate={reduced ? undefined : { y: [0, -5, 0] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut", delay: offset / 1000 }}
        className="relative"
      >
        <button
          type="button"
          onClick={() => setGreeting(true)}
          aria-label={label}
          className="block w-full cursor-pointer rounded-full"
          data-testid={testId}
          data-mood={mood}
          data-color={color}
        >
          <Shrimp
            mood={mood}
            facing={facing}
            color={color}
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
  );
}
