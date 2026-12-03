"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createFrameLog, SLOW_FRAME_MS, storyPartAt } from "@/lib/frame-log";
import type { Stage } from "@/lib/scene";
import { debugStats, subscribe } from "@/lib/scroll";
import { relaxedSeconds, type Timeline } from "@/lib/timeline";

/** The text is rewritten this often (milliseconds), not every frame, so the overlay costs next to nothing itself. */
const REFRESH_MS = 250;

/** 248 seconds as "4:08". Rounds the whole duration first, so 179.6 seconds is "3:00", never "2:60". */
const formatMinutes = (seconds: number) => {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/**
 * `?debug`, for the Creator's checks on a real phone (ticket 08f): live progress and the part of the story; the frame
 * rate, frame time and slowest frame of the last 2 seconds; how many photo textures the 3D scene holds now, and the
 * most it has held at once since the page opened (never more than 4); how many ScrollTriggers and ticker callbacks
 * exist (always 1 and 1); how long a relaxed pass takes; and, for every part of the story reached so far, how many of
 * its frames were slow and the slowest. After scrolling the whole story, that last table says where it stuttered.
 *
 * Frames are timed by the wall clock here, not by the ticker's `dt`: GSAP shortens any gap over half a second to
 * 33 ms, which would hide exactly the stalls this is for. Time with the page hidden (another app) is not counted.
 * iPhone Safari does not let a page read its own memory use, so there is no memory line.
 */
export default function DebugOverlay({ timeline, stageRef }: { timeline: Timeline; stageRef?: RefObject<Stage | null> }) {
  const ref = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const pace = `${timeline.scrollScreens.toFixed(1)} screens, about ${formatMinutes(relaxedSeconds(timeline))} at a relaxed pace`;
    const log = createFrameLog();
    let last: number | null = null;
    let sinceRefresh = REFRESH_MS;
    let mostPhotos = 0;
    const restart = () => {
      last = null;
    };
    document.addEventListener("visibilitychange", restart);

    const unsubscribe = subscribe((progress) => {
      if (document.hidden) return;
      const now = performance.now();
      const ms = last === null ? null : now - last;
      last = now;
      if (ms === null) return;
      const part = storyPartAt(timeline, progress);
      log.record(ms, part);
      const photos = stageRef?.current?.textures;
      if (photos !== undefined) mostPhotos = Math.max(mostPhotos, photos);
      sinceRefresh += ms;
      if (sinceRefresh < REFRESH_MS || !ref.current) return;
      sinceRefresh = 0;

      const { triggers, tickerCallbacks } = debugStats();
      const fps = log.averageMs > 0 ? Math.round(1000 / log.averageMs) : 0;
      const rows = log.parts.map((p) => `${p.part.padEnd(16)}${String(p.slow).padStart(5)} of ${String(p.frames).padEnd(6)}${`${Math.round(p.slowestMs)} ms`.padStart(7)}`);
      ref.current.textContent = [
        `progress ${progress.toFixed(3)}, ${part}`,
        `${fps} fps (${log.averageMs.toFixed(1)} ms), slowest in 2 s ${Math.round(log.recentSlowestMs)} ms`,
        `photo textures ${photos ?? "none (no 3D scene)"}, most at once ${mostPhotos}`,
        `ScrollTriggers ${triggers}, ticker callbacks ${tickerCallbacks}`,
        pace,
        `frames over ${SLOW_FRAME_MS} ms, and the slowest:`,
        ...rows,
      ].join("\n");
    });

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", restart);
    };
  }, [timeline, stageRef]);

  return <pre ref={ref} className="debug" aria-hidden="true" />;
}
