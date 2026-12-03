/**
 * The Celebration: the last moment of the site, after the Letter (see GLOSSARY.md). Everything here is a pure function
 * of scroll progress, so scrolling back undoes it exactly; only the Flyers' hover, her spin and the Confetti move by
 * time, and the scroll-driven part sets how much of each shows.
 *
 * The order is fixed: the Letter card lifts away, the Flyers rise into the last Cloud, and at its heart, while it
 * covers the whole screen, the world switches (the light-blush backdrop replaces the Sky, the camera frames the
 * couple standing full size, they stand upright and face her). Then the Cloud thins away, the Closing line writes
 * itself on, and the Confetti bursts once it is written.
 */
import { phaseOf, type CelebrationSpans } from "@/lib/timeline";

export type CelebrationView = {
  /** How far the Letter card has lifted off the top of the screen (0 to 1). The HUD fades by the same amount. */
  away: number;
  /** How far the Flyers have risen into the last Cloud (0 to 1). */
  rise: number;
  /** How far their 30 degree lean is undone (0 flying, 1 standing upright). */
  upright: number;
  /** How strongly the trail and Stardust show (1, fading to 0 as the Flyers enter the Cloud). */
  trail: number;
  /** How far through the last Cloud's stretch of scroll she is (0 to 1); the Cloud forms, covers and thins across it. */
  cloud: number;
  /** How opaque the Cloud's full-screen cover is: 1 only around its heart, where it hides everything. */
  veil: number;
  /** How far the last Cloud's colour has turned from the Sky's rose to the backdrop's blush (0 to 1), while it covers the screen. */
  blush: number;
  /** Past the heart of the Cloud: the Celebration's world shows (backdrop, camera, standing pose). Before it, the Sky's. */
  inside: boolean;
  /** The weight on her spin angle: 0 from the heart of the Cloud back, easing up to 1 as it clears. */
  spinWeight: number;
  /** How much of the Closing line is written (0 to 1). */
  closing: number;
  /** The Closing line is finished: the moment the Confetti bursts. */
  written: boolean;
  /** How strongly the Confetti shows: 1 once the Closing line is written, fading as she scrolls back up the line. */
  confetti: number;
};

/**
 * Where things happen inside the last Cloud's stretch (shares of it). The Flyers rise and stand up while it forms;
 * its full-screen cover is solid from `coverFrom` to `coverTo`, and the world switches at `heart`, in the middle of that.
 */
export const LAST_CLOUD = {
  /** The trail and Stardust are gone by here. */
  trailGone: 0.3,
  /** The Flyers have risen into the Cloud, and stand upright, by here. */
  risen: 0.45,
  uprightFrom: 0.1,
  /** The full-screen cover fades in over `rampIn` before `coverFrom`, is solid until `coverTo`, then fades over `rampOut`. */
  coverFrom: 0.45,
  coverTo: 0.55,
  rampIn: 0.12,
  rampOut: 0.12,
  heart: 0.5,
} as const;

/**
 * The couple standing in the Celebration, in Flyer heights. They are scaled to stand `height` tall, head to shoes, and
 * smaller still if any part of them (her streaming hair, say) would reach further than `reach` from the upright line
 * they spin about. They hover `hover` above the floor at the bottom of each slow bob, rising `bob` more at its top,
 * once every `bobSeconds`. The camera frames this whole space, so they never leave the screen however she spins them.
 */
export const STANDING = { height: 1, reach: 0.65, hover: 0.04, bob: 0.035, bobSeconds: 3.6 } as const;

/**
 * The Closing line at the top of the Celebration: it wraps at `wrapEm` (so it breaks after "Anniversary,"), its letters
 * are `emOfWidth` of the screen's width but at most `emOfHeight` of its height, it starts `top` of the way down, and its
 * two lines take `ems` of height, room for flourishes included. Keep in step with `.celebration-closing` in globals.css.
 */
export const CLOSING_LINE_AREA = { wrapEm: 12, top: 0.06, emOfWidth: 0.08, emOfHeight: 0.09, ems: 2.46 } as const;

/** How far down the screen (a share of its height) the Closing line reaches, for a screen of this width-to-height ratio. */
export function closingLineBottom(aspect: number): number {
  const A = CLOSING_LINE_AREA;
  return A.top + A.ems * Math.min(A.emOfWidth * aspect, A.emOfHeight);
}

/** The scroll progress at the heart of the last Cloud, where the world switches to the Celebration's. */
export function lastCloudHeart(spans: Pick<CelebrationSpans, "cloud">): number {
  return spans.cloud.from + LAST_CLOUD.heart * (spans.cloud.to - spans.cloud.from);
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

/** What the Celebration shows at `progress`. */
export function celebrationView(spans: CelebrationSpans, progress: number): CelebrationView {
  const u = phaseOf(spans.cloud, progress);
  const C = LAST_CLOUD;
  const heart = lastCloudHeart(spans);
  const closing = phaseOf(spans.closing, progress);
  return {
    away: smooth(phaseOf(spans.cardAway, progress)),
    rise: smooth(u / C.risen),
    upright: smooth((u - C.uprightFrom) / (C.risen - C.uprightFrom)),
    trail: 1 - smooth(u / C.trailGone),
    cloud: u,
    veil: smooth((u - (C.coverFrom - C.rampIn)) / C.rampIn) * (1 - smooth((u - C.coverTo) / C.rampOut)),
    blush: smooth((u - (C.coverFrom - C.rampIn)) / (C.coverTo + C.rampOut - (C.coverFrom - C.rampIn))),
    inside: progress >= heart,
    spinWeight: smooth((progress - heart) / (spans.cloud.to - heart)),
    closing,
    written: progress >= spans.closing.to,
    confetti: smooth(closing),
  };
}
