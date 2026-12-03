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
 * `?debug`, for the Creator's checks on a real phone: live progress and the part of the story; the frame rate, frame
 * time and slowest frame of the last 2 seconds; the photo textures the 3D scene holds now and the most at once (its
 * pool never holds more than 4); every texture on the graphics card now and the most at once (if that keeps climbing
 * as the story is scrolled back and forth, textures are not being freed); how many ScrollTriggers and ticker callbacks
 * exist (always 1 and 1); how long a relaxed pass takes; and, for every part of the story reached so far, how many of
 * its frames were slow and the slowest. After scrolling the whole story, that last table says where it stuttered.
 *
 * Frames are timed by the wall clock (lib/frame-log.ts), not by the ticker's `dt`: GSAP shortens any gap over half a
 * second to 33 ms, which would hide exactly the stalls this is for. Time with the page hidden (another app) is not
 * counted. iPhone Safari does not let a page read its own memory use, so the texture counts are the nearest there is.
 */
export default function DebugOverlay({ timeline, stageRef }: { timeline: Timeline; stageRef: RefObject<Stage | null> }) {
  const ref = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const pace = `${timeline.scrollScreens.toFixed(1)} screens, about ${formatMinutes(relaxedSeconds(timeline))} at a relaxed pace`;
    const log = createFrameLog();
    let lastRefreshMs = -Infinity;
    let mostPhotoTextures = 0;
    let mostGpuTextures = 0;
    const pause = () => log.pause();
    document.addEventListener("visibilitychange", pause);

    const unsubscribe = subscribe((progress) => {
      if (document.hidden) return;
      const nowMs = performance.now();
      const part = storyPartAt(timeline, progress);
      log.frame(nowMs, part);
      // Sampled every frame, so a moment's peak is never missed between two refreshes of the text.
      const stage = stageRef.current;
      const photoTextures = stage?.textures;
      const gpuTextures = stage?.gpuTextures;
      if (photoTextures != null) mostPhotoTextures = Math.max(mostPhotoTextures, photoTextures);
      if (gpuTextures != null) mostGpuTextures = Math.max(mostGpuTextures, gpuTextures);
      if (nowMs - lastRefreshMs < REFRESH_MS || !ref.current) return;
      lastRefreshMs = nowMs;

      const { triggers, tickerCallbacks } = debugStats();
      const fps = log.averageMs > 0 ? Math.round(1000 / log.averageMs) : 0;
      const rows = log.parts.map((p) => `${p.part.padEnd(16)}${String(p.slow).padStart(5)} of ${String(p.frames).padEnd(6)}${`${Math.round(p.slowestMs)} ms`.padStart(7)}`);
      ref.current.textContent = [
        `progress ${progress.toFixed(3)}, ${part}`,
        `${fps} fps (${log.averageMs.toFixed(1)} ms), slowest in 2 s ${Math.round(log.recentSlowestMs)} ms`,
        stage ? `photo textures ${photoTextures}, most at once ${mostPhotoTextures}` : "no 3D scene",
        ...(gpuTextures != null ? [`GPU textures ${gpuTextures}, most at once ${mostGpuTextures}`] : []),
        `ScrollTriggers ${triggers}, ticker callbacks ${tickerCallbacks}`,
        pace,
        `frames over ${SLOW_FRAME_MS} ms, and the slowest:`,
        ...rows,
      ].join("\n");
    });

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", pause);
    };
  }, [timeline, stageRef]);

  return <pre ref={ref} className="debug" aria-hidden="true" />;
}
