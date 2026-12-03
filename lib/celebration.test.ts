import { describe, expect, it } from "vitest";
import { CHAPTERS, CLOSING_LINE } from "@/content/memories";
import { CLOSING_LINE_AREA, celebrationView, closingLineBottom } from "@/lib/celebration";
import { PINYON } from "@/lib/fonts/pinyon";
import { buildTimeline } from "@/lib/timeline";
import { layoutText } from "@/lib/write-on";

// Hand-made stretches in sixteenths, so "halfway" is exact: card away, the last Cloud, the Closing line, then a hold.
const spans = {
  cardAway: { from: 0.25, to: 0.375 },
  cloud: { from: 0.375, to: 0.625 },
  closing: { from: 0.625, to: 0.875 },
};
const heart = 0.5;
const sweep = (from: number, to: number, n = 400) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

describe("celebrationView: what the Celebration shows at each point of the scroll", () => {
  it("shows nothing of it during the Letter: the card stays, the Flyers fly in the Sky with their trail", () => {
    expect(celebrationView(spans, 0.2)).toEqual({
      away: 0,
      rise: 0,
      upright: 0,
      trail: 1,
      cloud: 0,
      veil: 0,
      blush: 0,
      inside: false,
      spinWeight: 0,
      closing: 0,
      written: false,
      confetti: 0,
    });
  });

  it("lifts the card away first, before the Cloud forms", () => {
    expect(celebrationView(spans, 0.3125).away).toBeCloseTo(0.5);
    const cardGone = celebrationView(spans, 0.375);
    expect(cardGone.away).toBe(1);
    expect(cardGone.cloud).toBe(0);
    expect(cardGone.rise).toBe(0);
  });

  it("has the Flyers rise into the Cloud and stand upright by its heart, their trail and Stardust gone as they enter it", () => {
    const entering = celebrationView(spans, 0.4);
    expect(entering.rise).toBeGreaterThan(0);
    expect(entering.trail).toBeLessThan(1);
    const atHeart = celebrationView(spans, heart);
    expect(atHeart.rise).toBe(1);
    expect(atHeart.upright).toBe(1);
    expect(atHeart.trail).toBe(0);
  });

  it("switches to the Celebration's world only while the Cloud covers the whole screen, so nothing visibly jumps", () => {
    const ps = sweep(spans.cloud.from, spans.cloud.to);
    const switchAt = ps.findIndex((p) => celebrationView(spans, p).inside);
    expect(switchAt).toBeGreaterThan(0);
    expect(celebrationView(spans, ps[switchAt - 1]).veil).toBe(1);
    expect(celebrationView(spans, ps[switchAt]).veil).toBe(1);
    // ...and stays switched from there on.
    for (const p of ps.slice(switchAt)) expect(celebrationView(spans, p).inside).toBe(true);
  });

  it("clears the Cloud away completely by the end of its stretch", () => {
    const cleared = celebrationView(spans, spans.cloud.to);
    expect(cleared.veil).toBe(0);
    expect(cleared.cloud).toBe(1);
    expect(cleared.inside).toBe(true);
  });

  it("gives her spin its full weight once the Cloud has cleared, and none from the heart of the Cloud back", () => {
    expect(celebrationView(spans, spans.cloud.to).spinWeight).toBe(1);
    expect(celebrationView(spans, 0.95).spinWeight).toBe(1);
    expect(celebrationView(spans, heart).spinWeight).toBe(0);
    expect(celebrationView(spans, 0.3).spinWeight).toBe(0);
  });

  it("eases the spin weight down to 0 as she scrolls back into the Cloud, so the Flyers turn back to face her", () => {
    const back = sweep(spans.cloud.to, heart, 50).map((p) => celebrationView(spans, p).spinWeight);
    for (let i = 1; i < back.length; i++) expect(back[i]).toBeLessThanOrEqual(back[i - 1]);
    expect(back[0]).toBe(1);
    expect(back[back.length - 1]).toBe(0);
  });

  it("writes the Closing line on once the Cloud has cleared, and says when it is finished", () => {
    expect(celebrationView(spans, spans.cloud.to).closing).toBe(0);
    expect(celebrationView(spans, 0.75).closing).toBeCloseTo(0.5);
    expect(celebrationView(spans, 0.75).written).toBe(false);
    expect(celebrationView(spans, spans.closing.to).written).toBe(true);
    expect(celebrationView(spans, 1).closing).toBe(1);
  });

  it("lets the Confetti show from the moment the Closing line is written, and fades it as she scrolls back up the line", () => {
    expect(celebrationView(spans, 0.875).confetti).toBe(1);
    expect(celebrationView(spans, 1).confetti).toBe(1);
    const back = sweep(spans.closing.to, spans.closing.from, 50).map((p) => celebrationView(spans, p).confetti);
    for (let i = 1; i < back.length; i++) expect(back[i]).toBeLessThanOrEqual(back[i - 1]);
    expect(back[back.length - 1]).toBe(0);
  });

  it("gives the same view for the same progress, so scrolling back undoes it", () => {
    const ps = [0.3, 0.42, 0.5, 0.58, 0.7, 0.9];
    const forward = ps.map((p) => celebrationView(spans, p));
    const backward = [...ps].reverse().map((p) => celebrationView(spans, p)).reverse();
    expect(backward).toEqual(forward);
  });

  it("works on the real timeline: the page ends inside the Celebration, its Closing line written and the spin at full weight", () => {
    const timeline = buildTimeline(CHAPTERS);
    const end = celebrationView(timeline.celebration, 1);
    expect(end.inside).toBe(true);
    expect(end.written).toBe(true);
    expect(end.spinWeight).toBe(1);
    expect(celebrationView(timeline.celebration, timeline.letter.signOff.to).inside).toBe(false);
  });
});

describe("the Closing line's place at the top of the screen", () => {
  const laid = layoutText(CLOSING_LINE, PINYON, { maxWidth: CLOSING_LINE_AREA.wrapEm * PINYON.unitsPerEm, align: "center" });

  it("breaks into two lines after \"Anniversary,\"", () => {
    expect(laid.rows).toBe(2);
    expect(laid.glyphs.filter((g) => g.row === 1)).toHaveLength("mylove.".length);
  });

  it("centres the second line under the first", () => {
    const row = (r: number) => laid.glyphs.filter((g) => g.row === r);
    const first = row(0);
    const second = row(1);
    expect(first[0].x).toBe(0);
    expect(second[0].x).toBeGreaterThan(0.3 * laid.width);
    expect(second[0].x).toBeLessThan(0.45 * laid.width);
  });

  it("fits the room kept for it, flourishes included, so it can never reach the Flyers", () => {
    const pad = 260; // components/WriteOnText.tsx keeps this much room round the letters
    expect((laid.height + 2 * pad) / PINYON.unitsPerEm).toBeLessThanOrEqual(CLOSING_LINE_AREA.ems);
  });

  it("takes the top sixth of a phone and under a third of a laptop", () => {
    expect(closingLineBottom(390 / 844)).toBeGreaterThan(0.1);
    expect(closingLineBottom(390 / 844)).toBeLessThan(1 / 6);
    expect(closingLineBottom(1440 / 900)).toBeLessThan(1 / 3);
    expect(closingLineBottom(1440 / 900)).toBeGreaterThan(closingLineBottom(390 / 844));
  });
});
