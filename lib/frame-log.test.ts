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

  // GLOSSARY.md: the dive is the Cloud pass into Year 2 until the Flyers are level over the Sea; the Turn-around is the
  // pull-up out of the Sea until they come out of the Cloud pass into Year 3 facing her.
  it("names the dive and the Turn-around, the two moments inside Years 2 and 3 the phone check watches", () => {
    const e = 1e-4; // about 0.005 screens
    const [, dive, turnAround] = timeline.passes;
    expect(storyPartAt(timeline, dive.from - e)).toBe("Year 2");
    expect(storyPartAt(timeline, dive.from + e)).toBe("the dive");
    expect(storyPartAt(timeline, timeline.levelAt - e)).toBe("the dive");
    expect(storyPartAt(timeline, timeline.levelAt + e)).toBe("Year 2");
    expect(storyPartAt(timeline, timeline.pullUpFrom - e)).toBe("Year 2");
    expect(storyPartAt(timeline, timeline.pullUpFrom + e)).toBe("the Turn-around");
    expect(storyPartAt(timeline, turnAround.to - e)).toBe("the Turn-around");
    expect(storyPartAt(timeline, turnAround.to + e)).toBe("Year 3");
  });
});

/** A frame log on a made-up clock: `draw(ms, part, n)` draws n frames of `ms` each in `part`; `close()` ends the last one drawn. */
function clocked() {
  const log = createFrameLog();
  let nowMs = 0;
  return {
    log,
    draw(ms: number, part: string, n = 1) {
      for (let i = 0; i < n; i++) {
        log.frame(nowMs, part);
        nowMs += ms;
      }
    },
    close() {
      log.frame(nowMs, "next");
      log.pause(); // so the next `draw` starts the clock afresh instead of ending a frame of 0 ms
    },
  };
}

describe("createFrameLog: how long frames take, for ?debug", () => {
  it("counts the frames slower than 25 ms in each part of the story, with its slowest, in the order first reached", () => {
    const { log, draw, close } = clocked();
    draw(16, "Intro", 3);
    draw(40, "Year 1");
    draw(17, "Year 1");
    draw(700, "the dive");
    draw(25, "Year 1"); // scrolled back: the same row, and exactly 25 ms is not slow
    close();
    expect(log.parts).toEqual([
      { part: "Intro", frames: 3, slow: 0, slowestMs: 16 },
      { part: "Year 1", frames: 3, slow: 1, slowestMs: 40 },
      { part: "the dive", frames: 1, slow: 1, slowestMs: 700 },
    ]);
  });

  it("counts a slow frame in the part it was drawn in, even when the stall lets the scroll reach the next part", () => {
    const log = createFrameLog();
    log.frame(0, "Year 1");
    log.frame(16, "Year 1"); // this frame, drawn in Year 1, takes 300 ms...
    log.frame(316, "the dive"); // ...and by the next one the scroll has reached the dive
    log.frame(332, "the dive");
    expect(log.parts).toEqual([
      { part: "Year 1", frames: 2, slow: 1, slowestMs: 300 },
      { part: "the dive", frames: 1, slow: 0, slowestMs: 16 },
    ]);
  });

  it("does not count the time the page was hidden (another app) as a frame", () => {
    const log = createFrameLog();
    log.frame(0, "Year 2");
    log.frame(16, "Year 2");
    log.pause();
    log.frame(60_000, "Year 2"); // back a minute later: the clock starts again here
    log.frame(60_016, "Year 2");
    expect(log.parts).toEqual([{ part: "Year 2", frames: 2, slow: 0, slowestMs: 16 }]);
    expect(log.recentSlowestMs).toBe(16);
  });

  it("shows the slowest frame of the last 2 seconds, and lets it go once 2 seconds of frames have followed it", () => {
    const { log, draw, close } = clocked();
    draw(16, "Year 2", 10);
    close();
    expect(log.recentSlowestMs).toBe(16);
    draw(90, "Year 2");
    draw(20, "Year 2", 99); // 1.98 seconds after it
    close();
    expect(log.recentSlowestMs).toBe(90);
    draw(20, "Year 2"); // 2 seconds after it
    close();
    expect(log.recentSlowestMs).toBe(20);
  });

  it("averages the frame time over the last 2 seconds", () => {
    const { log, draw, close } = clocked();
    expect(log.averageMs).toBe(0); // nothing drawn yet
    draw(10, "Year 3", 200);
    close();
    expect(log.averageMs).toBe(10);
    draw(20, "Year 3", 50);
    close();
    // The last 2 seconds: 50 frames of 20 ms and the 100 frames of 10 ms before them.
    expect(log.averageMs).toBeCloseTo(2000 / 150, 6);
  });
});
