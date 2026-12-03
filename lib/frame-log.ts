/**
 * For `?debug` on a real phone: how long frames take, and in which part of the story the slow ones fall, so one look
 * at the overlay after scrolling the whole story says where it stutters.
 */
import type { Timeline } from "@/lib/timeline";

/**
 * The part of the story a scroll position is in, in the words of GLOSSARY.md. Two moments inside the Chapters get their
 * own names: the dive, from its Cloud pass (`passes[1]`, the one into Year 2) until the Flyers are level over the Sea,
 * and the Turn-around, from the pull-up out of the Sea until its Cloud pass (`passes[2]`, the one into Year 3) clears.
 * The steep plunge before the dive's Cloud pass counts as Year 1.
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
  /**
   * A frame starts now (milliseconds by the wall clock, such as `performance.now()`), showing this part of the story.
   * It also ends the frame before: the time since then is that frame's, and counts towards the part it showed.
   */
  frame(nowMs: number, part: string): void;
  /** The page was hidden or shown again: the time since the last frame is not a frame, and the next frame starts the clock again. */
  pause(): void;
  /** The average time of the recent frames (milliseconds); 0 before the first. 1000 divided by it is the frame rate. */
  readonly averageMs: number;
  /** The slowest of the recent frames (milliseconds). */
  readonly recentSlowestMs: number;
  /** Every part seen so far, in the order first reached. */
  readonly parts: readonly PartTally[];
};

export function createFrameLog(): FrameLog {
  const parts = new Map<string, PartTally>();
  // The recent frames' times, oldest first, and their total. A frame leaves once the frames after it add up to RECENT_MS.
  const recent: number[] = [];
  let recentTotalMs = 0;
  // The frame in progress: when it started and the part it shows. Null before the first frame and after a pause.
  let current: { startMs: number; part: string } | null = null;

  const record = (frameMs: number, part: string) => {
    recent.push(frameMs);
    recentTotalMs += frameMs;
    while (recent.length > 1 && recentTotalMs - recent[0] >= RECENT_MS) recentTotalMs -= recent.shift()!;
    let tally = parts.get(part);
    if (!tally) {
      tally = { part, frames: 0, slow: 0, slowestMs: 0 };
      parts.set(part, tally);
    }
    tally.frames += 1;
    if (frameMs > SLOW_FRAME_MS) tally.slow += 1;
    tally.slowestMs = Math.max(tally.slowestMs, frameMs);
  };

  return {
    frame(nowMs, part) {
      if (current) record(nowMs - current.startMs, current.part);
      current = { startMs: nowMs, part };
    },
    pause() {
      current = null;
    },
    get averageMs() {
      return recent.length ? recentTotalMs / recent.length : 0;
    },
    get recentSlowestMs() {
      return recent.length ? Math.max(...recent) : 0;
    },
    get parts() {
      return [...parts.values()];
    },
  };
}
