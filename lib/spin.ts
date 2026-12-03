/**
 * Her spin in the Celebration: dragging sideways (finger or mouse) turns the Flyers like a turntable, about the upright
 * line through their middle. A quick swipe leaves a little momentum that dies out; about 3 seconds after she lets go
 * (or arrives) they ease into a slow turn of their own; the left and right arrow keys give a short push.
 *
 * This part moves by time. The scroll only weighs it: the angle shown is her angle times a weight that is 1 in the
 * Celebration and eases to 0 as she scrolls back into the last Cloud (`CelebrationView.spinWeight`), so the Flyers
 * turn back to face her the short way. Nothing moves by time while she is part way back, and at 0 it all starts afresh.
 */

export const SPIN = {
  /** Seconds left alone before the slow turn of their own begins, and how long it takes to ease up to speed. */
  idleAfter: 3,
  idleRamp: 1.5,
  /** Seconds for one whole slow turn of their own. */
  idleTurnSeconds: 22.5,
  /** Of a swipe's speed at release, how much carries on, and how quickly (seconds) that dies away. */
  carry: 0.5,
  momentumSeconds: 0.3,
  /** Never spins faster than this (radians a second), however hard the swipe. */
  maxSpeed: 12,
  /** One press of an arrow key: this much speed (radians a second), which dies away like momentum. */
  keySpeed: 3,
  /** A drag counts as spinning them (and the hint goes) once it has moved this share of the screen's width. */
  spunAfter: 0.02,
} as const;

export type Spin = {
  /** She put a finger or the mouse down on the Flyers' drag surface. */
  grab(): void;
  /** She moved `dx` pixels sideways on a surface `width` pixels wide: across the whole width is one full turn. */
  drag(dx: number, width: number): void;
  /** She lifted her finger or the mouse button (or the browser took the drag over for a scroll). */
  release(): void;
  /** An arrow key: +1 turns them one way, -1 the other. */
  nudge(direction: 1 | -1): void;
  /** Moves the spin on by `dt` seconds at this scroll `weight` (0 to 1); returns the angle to show, in radians. */
  step(dt: number, weight: number): number;
  /** Whether she has spun them herself yet (the spin hint goes once she has). */
  readonly spun: boolean;
};

const TAU = 2 * Math.PI;
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};
/** The same turn, brought within half a turn of facing her. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const clampSpeed = (v: number) => Math.min(SPIN.maxSpeed, Math.max(-SPIN.maxSpeed, v));

export function createSpin(): Spin {
  let angle = 0;
  /** The angle at the last step, so a drag's speed can be measured. */
  let last = 0;
  /** Radians a second: a drag's measured speed while held, the momentum after. */
  let speed = 0;
  /** Seconds left alone, fully in the Celebration. */
  let idle = 0;
  let held = false;
  let dragged = 0;
  let spun = false;

  return {
    grab() {
      held = true;
      dragged = 0;
      speed = 0;
      idle = 0;
    },

    drag(dx, width) {
      if (!(width > 0)) return;
      angle += (dx / width) * TAU;
      dragged += Math.abs(dx) / width;
      if (dragged >= SPIN.spunAfter) spun = true;
    },

    release() {
      if (!held) return;
      held = false;
      speed = clampSpeed(speed * SPIN.carry);
      idle = 0;
    },

    nudge(direction) {
      speed = clampSpeed(speed + direction * SPIN.keySpeed);
      idle = 0;
      spun = true;
    },

    step(dt, weight) {
      if (weight <= 0) {
        // All the way back in the Cloud: they face her, and everything starts afresh when she comes back.
        angle = last = speed = idle = 0;
        return 0;
      }
      if (held) {
        if (dt > 0) speed = clampSpeed(0.5 * speed + 0.5 * ((angle - last) / dt));
      } else if (weight >= 1) {
        angle += speed * dt;
        speed *= Math.exp(-dt / SPIN.momentumSeconds);
        idle += dt;
        angle += (TAU / SPIN.idleTurnSeconds) * smooth((idle - SPIN.idleAfter) / SPIN.idleRamp) * dt;
      }
      // Kept within half a turn of facing her, so scrolling back turns them the short way. Fully in the Celebration the
      // weight is 1 and the turn shown is the same; part way back nothing moves by time, so it never changes there.
      if (weight >= 1) angle = wrap(angle);
      last = angle;
      return angle * weight;
    },

    get spun() {
      return spun;
    },
  };
}
