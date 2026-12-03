import { describe, expect, it } from "vitest";
import { CHAPTERS } from "@/content/memories";
import { createFrameLog, storyPartAt } from "@/lib/frame-log";
import { buildTimeline } from "@/lib/timeline";

const timeline = buildTimeline(CHAPTERS);
/** Progress at this many screens into the page. */
const at = (screens: number) => screens / timeline.scrollScreens;

describe("storyPartAt: which part of the story a scroll position is in, for ?debug", () => {
  // The budget in the spec: Intro 0.7, How we met to 6.3, Year 1 to 22.7, Year 2 to 34.3, Year 3 to 45.9 screens, then the Letter and the Celebration.
  it("names the Intro, each Chapter by its title, the Letter and the Celebration", () => {
    expect(storyPartAt(timeline, 0)).toBe("Intro");
    expect(storyPartAt(timeline, at(0.5))).toBe("Intro");
    expect(storyPartAt(timeline, at(3))).toBe("How we met");
    expect(storyPartAt(timeline, at(15))).toBe("Year 1");
    expect(storyPartAt(timeline, at(28))).toBe("Year 2");
    expect(storyPartAt(timeline, at(40))).toBe("Year 3");
    expect(storyPartAt(timeline, at(48))).toBe("the Letter");
    expect(storyPartAt(timeline, 1)).toBe("the Celebration");
  });

  // The dive: the Cloud pass into Year 2 (22.75 to 23.25 screens) until the Flyers are level over the Sea 0.6 later.
  // The Turn-around: the pull-up 0.15 after the last Sea picture (alongside at 33.9) until the Cloud pass into Year 3 clears (34.85).
  it("names the dive and the Turn-around, the two moments ticket 08f watches inside Years 2 and 3", () => {
    expect(storyPartAt(timeline, at(22.72))).toBe("Year 2");
    expect(storyPartAt(timeline, at(22.8))).toBe("the dive");
    expect(storyPartAt(timeline, at(23.8))).toBe("the dive");
    expect(storyPartAt(timeline, at(23.9))).toBe("Year 2");
    expect(storyPartAt(timeline, at(34.0))).toBe("Year 2");
    expect(storyPartAt(timeline, at(34.1))).toBe("the Turn-around");
    expect(storyPartAt(timeline, at(34.8))).toBe("the Turn-around");
    expect(storyPartAt(timeline, at(34.9))).toBe("Year 3");
  });
});

describe("createFrameLog: how long frames take, for ?debug", () => {
  it("counts the frames slower than 25 ms in each part of the story, with its slowest, in the order she reached them", () => {
    const log = createFrameLog();
    for (let i = 0; i < 3; i++) log.record(16, "Intro");
    log.record(40, "Year 1");
    log.record(17, "Year 1");
    log.record(700, "the dive");
    log.record(25, "Year 1"); // scrolled back: the same row, and exactly 25 ms is not slow
    expect(log.parts).toEqual([
      { part: "Intro", frames: 3, slow: 0, slowestMs: 16 },
      { part: "Year 1", frames: 3, slow: 1, slowestMs: 40 },
      { part: "the dive", frames: 1, slow: 1, slowestMs: 700 },
    ]);
  });

  it("shows the slowest frame of the last 2 seconds, and lets it go once 2 seconds of frames have followed it", () => {
    const log = createFrameLog();
    for (let i = 0; i < 10; i++) log.record(16, "Year 2");
    expect(log.recentSlowestMs).toBe(16);
    log.record(90, "Year 2");
    for (let i = 0; i < 99; i++) log.record(20, "Year 2"); // 1.98 seconds after it
    expect(log.recentSlowestMs).toBe(90);
    log.record(20, "Year 2"); // 2 seconds after it
    expect(log.recentSlowestMs).toBe(20);
  });

  it("averages the frame time over the last 2 seconds", () => {
    const log = createFrameLog();
    expect(log.averageMs).toBe(0); // nothing drawn yet
    for (let i = 0; i < 200; i++) log.record(10, "Year 3");
    expect(log.averageMs).toBe(10);
    for (let i = 0; i < 50; i++) log.record(20, "Year 3");
    // The last 2 seconds: 50 frames of 20 ms and the 100 frames of 10 ms before them.
    expect(log.averageMs).toBeCloseTo(2000 / 150, 6);
  });
});
