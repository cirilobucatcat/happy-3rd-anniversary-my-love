/**
 * For `?debug` on a real phone (ticket 08f): how long frames take, and in which part of the story the slow ones fall,
 * so one look at the overlay after scrolling the whole story says where it stutters.
 */
import type { Timeline } from "@/lib/timeline";

/**
 * The part of the story a scroll position is in, in the words the tickets use. Two moments inside the Chapters get their
 * own names: the dive (the Cloud pass into Year 2, until the Flyers are level over the Sea) and the Turn-around (the
 * pull-up out of the Sea, until the Cloud pass into Year 3 clears), as lib/scene.ts reads them from `passes`.
 */
export function storyPartAt(timeline: Timeline, progress: number): string {
  const { chapters, celebration, passes } = timeline;
  if (progress >= celebration.cardAway.from) return "the Celebration";
  const dive = passes[1];
  if (dive && progress >= dive.from && progress < timeline.levelAt) return "the dive";
  const turnAround = passes[2];
  if (turnAround && progress >= timeline.pullUpFrom && progress < turnAround.to) return "the Turn-around";
  if (chapters.length === 0 || progress < chapters[0].from) return "Intro";
  const chapter = chapters.find((c) => progress < c.to);
  return chapter ? chapter.title : "the Letter";
}

/** A frame slower than this (milliseconds) missed at least one refresh of a 60 Hz screen: a stutter. */
export const SLOW_FRAME_MS = 25;
/** "Recent" frames: those within this long (milliseconds) of the newest. */
export const RECENT_MS = 2000;

/** One part of the story: how many frames were drawn in it, how many were slow, and the slowest (milliseconds). */
export type PartTally = { part: string; frames: number; slow: number; slowestMs: number };

export type FrameLog = {
  /** One frame: how long it took (milliseconds, by the wall clock) and the part of the story it was drawn in. */
  record(ms: number, part: string): void;
  /** The average time of the recent frames (milliseconds); 0 before the first. 1000 divided by it is the frame rate. */
  readonly averageMs: number;
  /** The slowest of the recent frames (milliseconds). */
  readonly recentSlowestMs: number;
  /** Every part seen so far, in the order she first reached it. */
  readonly parts: readonly PartTally[];
};

export function createFrameLog(): FrameLog {
  const parts = new Map<string, PartTally>();
  // The recent frames, oldest first, and how long they add up to. A frame leaves once the frames after it add up to RECENT_MS.
  const recent: number[] = [];
  let recentTotal = 0;
  return {
    record(ms, part) {
      recent.push(ms);
      recentTotal += ms;
      while (recent.length > 1 && recentTotal - recent[0] >= RECENT_MS) recentTotal -= recent.shift()!;

      let tally = parts.get(part);
      if (!tally) {
        tally = { part, frames: 0, slow: 0, slowestMs: 0 };
        parts.set(part, tally);
      }
      tally.frames += 1;
      if (ms > SLOW_FRAME_MS) tally.slow += 1;
      tally.slowestMs = Math.max(tally.slowestMs, ms);
    },
    get averageMs() {
      return recent.length ? recentTotal / recent.length : 0;
    },
    get recentSlowestMs() {
      return recent.length ? Math.max(...recent) : 0;
    },
    get parts() {
      return [...parts.values()];
    },
  };
}
