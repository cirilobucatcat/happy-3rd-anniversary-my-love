import { InstancedMesh } from "three";
import { describe, expect, it } from "vitest";
import { CONFETTI_COLOURS, CONFETTI_COUNT, confettiPieces, createConfetti, stepConfetti } from "@/lib/confetti";

const FRAME = 1 / 60;
const written = { written: true, confetti: 1 };
const writing = { written: false, confetti: 0.4 };

/** Seconds since the burst after a run of frames at the given views. */
function play(views: { written: boolean; confetti: number }[], start: number | null = null): number | null {
  let since = start;
  for (const view of views) since = stepConfetti(since, view, FRAME);
  return since;
}

describe("stepConfetti: when the Confetti bursts, and how long ago", () => {
  it("waits while the Closing line is still being written", () => {
    expect(play(Array(60).fill(writing))).toBeNull();
  });

  it("bursts the moment the Closing line is written, then counts the time since", () => {
    expect(play([writing, written])).toBe(0);
    expect(play([writing, written, ...Array(60).fill(written)])).toBeCloseTo(1, 9);
  });

  it("carries on, without bursting again, if she only scrolls back a little way and comes forward again", () => {
    const since = play([written, ...Array(30).fill(written), ...Array(30).fill({ written: false, confetti: 0.5 }), ...Array(30).fill(written)]);
    expect(since).toBeCloseTo(1.5, 9);
  });

  it("is gone once she has scrolled back to the start of the Closing line, and bursts again when she comes forward past it", () => {
    const back = play([written, ...Array(60).fill(written), { written: false, confetti: 0 }]);
    expect(back).toBeNull();
    expect(play([writing, written], back)).toBe(0);
  });
});

describe("confettiPieces: where every piece is, by time since the burst", () => {
  const pieces = (t: number) => confettiPieces(t);
  const showing = (t: number) => pieces(t).filter((p) => p.alpha > 0.01);

  it("is about 150 pieces, light enough for an iPhone", () => {
    expect(CONFETTI_COUNT).toBeGreaterThanOrEqual(120);
    expect(CONFETTI_COUNT).toBeLessThanOrEqual(180);
    expect(pieces(1)).toHaveLength(CONFETTI_COUNT);
  });

  it("bursts out from both sides of the screen at once", () => {
    const early = showing(0.12);
    expect(early.length).toBeGreaterThan(CONFETTI_COUNT / 4);
    const left = early.filter((p) => p.x < -0.6).length;
    const right = early.filter((p) => p.x > 0.6).length;
    expect(left + right).toBeGreaterThan(0.8 * early.length);
    expect(Math.min(left, right)).toBeGreaterThan(0.35 * early.length);
  });

  it("flies up and in, then spreads across the whole screen", () => {
    const spread = showing(5);
    expect(spread).toHaveLength(CONFETTI_COUNT);
    for (const band of [[-1, -0.33], [-0.33, 0.33], [0.33, 1]]) {
      expect(spread.filter((p) => p.x >= band[0] && p.x < band[1]).length).toBeGreaterThan(CONFETTI_COUNT / 6);
    }
    expect(Math.max(...showing(0.8).map((p) => p.y))).toBeGreaterThan(0.3);
  });

  it("then falls gently, a few seconds to cross the screen, and never stops falling", () => {
    for (const t of [10, 600, 3600]) {
      const now = pieces(t);
      const soon = pieces(t + 0.5);
      const falls = now.map((p, i) => p.y - soon[i].y).filter((d) => Math.abs(d) < 1); // not counting a piece starting again at the top
      const fall = falls.reduce((a, b) => a + b, 0) / falls.length / 0.5; // screen half-heights a second
      expect(fall).toBeGreaterThan(0.08);
      expect(fall).toBeLessThan(0.4);
      for (const p of now) {
        expect(p.alpha).toBeGreaterThan(0.99);
        expect(Math.abs(p.y)).toBeLessThanOrEqual(1.2);
      }
    }
  });

  it("tumbles and flutters as it falls", () => {
    const a = pieces(10);
    const b = pieces(10.2);
    const turning = a.filter((p, i) => Math.abs(p.rotation[0] - b[i].rotation[0]) + Math.abs(p.rotation[1] - b[i].rotation[1]) > 0.1);
    expect(turning.length).toBeGreaterThan(0.8 * CONFETTI_COUNT);
  });

  it("sits around the Flyers in depth: some pieces in front of them and some behind", () => {
    const all = pieces(10);
    expect(all.filter((p) => p.depth > 0.2).length).toBeGreaterThan(CONFETTI_COUNT / 5);
    expect(all.filter((p) => p.depth < -0.2).length).toBeGreaterThan(CONFETTI_COUNT / 5);
  });

  it("is paper in hot pink, coral, gold and black, with a few small hearts, and no cream to vanish against the backdrop", () => {
    const all = pieces(10);
    const used = new Set(all.map((p) => p.colour));
    for (const c of used) expect(CONFETTI_COLOURS).toContain(c);
    expect(used.size).toBe(4);
    const hearts = all.filter((p) => p.shape === "heart").length;
    expect(hearts).toBeGreaterThanOrEqual(6);
    expect(hearts).toBeLessThanOrEqual(CONFETTI_COUNT / 8);
  });
});

describe("createConfetti", () => {
  it("draws every piece in one instanced mesh", () => {
    const confetti = createConfetti();
    expect(confetti.mesh).toBeInstanceOf(InstancedMesh);
    expect(confetti.mesh.count).toBe(CONFETTI_COUNT);
    confetti.dispose();
  });
});
