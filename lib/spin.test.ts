import { describe, expect, it } from "vitest";
import { createSpin } from "@/lib/spin";

const TAU = 2 * Math.PI;
const FRAME = 1 / 60;

/** Runs the spin for `seconds` of frames at `weight`; returns the angle shown on the last frame. */
function run(spin: ReturnType<typeof createSpin>, seconds: number, weight = 1): number {
  let shown = 0;
  for (let t = 0; t < seconds - 1e-9; t += FRAME) shown = spin.step(FRAME, weight);
  return shown;
}

/** The turn between two angles, the short way round (the Flyers' rotation only matters modulo a full turn). */
const turnBetween = (a: number, b: number) => {
  const d = (((b - a) % TAU) + TAU) % TAU;
  return d > Math.PI ? d - TAU : d;
};

/** She drags `turns` of the screen's width over `seconds`, a frame at a time, then lets go. */
function swipe(spin: ReturnType<typeof createSpin>, widths: number, seconds: number) {
  spin.grab();
  const frames = Math.round(seconds / FRAME);
  for (let i = 0; i < frames; i++) {
    spin.drag((widths * 400) / frames, 400);
    spin.step(FRAME, 1);
  }
  spin.release();
}

describe("createSpin: turning the Flyers in the Celebration", () => {
  it("faces her to begin with", () => {
    expect(createSpin().step(FRAME, 1)).toBe(0);
  });

  it("turns them by how far she drags sideways: across the whole screen is one full turn", () => {
    const spin = createSpin();
    spin.grab();
    spin.drag(100, 400);
    expect(spin.step(FRAME, 1)).toBeCloseTo(TAU / 4, 9);
    spin.drag(-50, 400);
    expect(spin.step(FRAME, 1)).toBeCloseTo(TAU / 8, 9);
  });

  it("keeps a little momentum after a quick swipe, which dies out within a second or two", () => {
    const spin = createSpin();
    swipe(spin, 0.25, 0.25);
    const atRelease = spin.step(0, 1);
    const later = run(spin, 0.3);
    expect(later - atRelease).toBeGreaterThan(0.1);
    const settled = run(spin, 1.5);
    expect(run(spin, 1) - settled).toBeLessThan(0.02);
    // A little, not a fling: well under a turn more than she dragged.
    expect(settled).toBeLessThan(TAU / 4 + TAU / 4);
  });

  it("eases into a slow turn of its own about 3 seconds after she lets go: about one turn in 20 to 25 seconds", () => {
    const spin = createSpin();
    swipe(spin, 0.1, 0.5);
    run(spin, 2.5);
    const before = spin.step(0, 1);
    run(spin, 0.4);
    expect(Math.abs(turnBetween(before, spin.step(0, 1)))).toBeLessThan(0.01); // still at rest just before 3 seconds
    run(spin, 4); // eased in by now
    const from = spin.step(0, 1);
    let travelled = 0;
    let last = from;
    for (let i = 0; i < 10 * 60; i++) {
      const now = spin.step(FRAME, 1);
      travelled += turnBetween(last, now);
      last = now;
    }
    const secondsPerTurn = (10 * TAU) / Math.abs(travelled);
    expect(secondsPerTurn).toBeGreaterThanOrEqual(20);
    expect(secondsPerTurn).toBeLessThanOrEqual(25);
  });

  it("turns slowly on its own from when she arrives, too, if she never touches them", () => {
    const spin = createSpin();
    expect(Math.abs(run(spin, 2.9))).toBeLessThan(1e-9);
    expect(Math.abs(run(spin, 4))).toBeGreaterThan(0.05);
  });

  it("stops the slow turn the moment she takes hold again", () => {
    const spin = createSpin();
    run(spin, 8);
    spin.grab();
    const held = spin.step(FRAME, 1);
    expect(run(spin, 2)).toBeCloseTo(held, 9);
  });

  it("never jumps: the angle shown moves smoothly, turn after turn", () => {
    const spin = createSpin();
    let last = spin.step(FRAME, 1);
    for (let i = 0; i < 90 * 60; i++) {
      const now = spin.step(FRAME, 1);
      expect(Math.abs(turnBetween(last, now))).toBeLessThan(0.02);
      last = now;
    }
  });

  it("shows her angle times the weight, so the Flyers turn back to face her as she scrolls back into the Cloud", () => {
    const spin = createSpin();
    spin.grab();
    spin.drag(100, 400);
    spin.release();
    expect(spin.step(0, 1)).toBeCloseTo(TAU / 4, 9);
    expect(spin.step(0, 0.5)).toBeCloseTo(TAU / 8, 9);
    expect(spin.step(0, 0)).toBe(0);
  });

  it("turns back to face her the short way, however many turns they made", () => {
    const spin = createSpin();
    run(spin, 70); // a few slow turns of their own
    for (const weight of [0.9, 0.5, 0.1]) expect(Math.abs(spin.step(0, weight))).toBeLessThanOrEqual(weight * Math.PI + 1e-9);
  });

  it("holds still while she is part way back into the Cloud, with no slow turn of its own", () => {
    const spin = createSpin();
    run(spin, 8);
    const halfway = spin.step(0, 0.5);
    expect(run(spin, 5, 0.5)).toBeCloseTo(halfway, 9);
  });

  it("faces her afresh, and waits again before turning, when she comes back after scrolling all the way into the Cloud", () => {
    const spin = createSpin();
    run(spin, 10);
    spin.step(FRAME, 0);
    expect(spin.step(FRAME, 1)).toBe(0);
    expect(Math.abs(run(spin, 2.5))).toBeLessThan(1e-9);
  });

  it("turns with the left and right arrow keys too, a short push that dies out", () => {
    const spin = createSpin();
    spin.nudge(1);
    const right = run(spin, 1.5);
    expect(right).toBeGreaterThan(0.2);
    expect(right).toBeLessThan(TAU / 4);
    spin.nudge(-1);
    expect(run(spin, 1.5)).toBeLessThan(right);
  });

  it("remembers that she has spun them (to hide the hint), and not before", () => {
    const spin = createSpin();
    run(spin, 10);
    expect(spin.spun).toBe(false);
    spin.grab();
    spin.drag(30, 400);
    expect(spin.spun).toBe(true);
    const keys = createSpin();
    keys.nudge(-1);
    expect(keys.spun).toBe(true);
  });
});
