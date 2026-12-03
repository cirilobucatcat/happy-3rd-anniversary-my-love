"use client";

import { useEffect, useRef } from "react";
import WriteOnText from "@/components/WriteOnText";
import { CLOSING_LINE } from "@/content/memories";
import { CLOSING_LINE_AREA, celebrationView } from "@/lib/celebration";
import { subscribe } from "@/lib/scroll";
import type { Spin } from "@/lib/spin";
import type { Timeline } from "@/lib/timeline";

/** Remembers, for as long as the tab is open, that she has spun the Flyers, so the hint never comes back. */
const SPUN_KEY = "anniversary-spun";
/** The still picture of the Flyers standing, for the plain list (made by scripts/make-celebration-still.mjs), and its size in pixels. */
export const STILL = { src: "/celebration/flyers.png", width: 900, height: 1200, alt: "The two of us" } as const;
/** What a screen reader calls the Celebration. */
const LABEL = "Happy anniversary";

const spunBefore = () => {
  try {
    return window.sessionStorage.getItem(SPUN_KEY) === "1";
  } catch {
    return false;
  }
};
const rememberSpun = () => {
  try {
    window.sessionStorage.setItem(SPUN_KEY, "1");
  } catch {
    /* Private browsing: the hint may show again after a reload, which is fine. */
  }
};

/** Whether a key press belongs to something she is typing in, not to the page. */
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

/**
 * The Celebration's page layer, over the 3D scene (which draws the Flyers standing, their shadow and the Confetti,
 * lib/scene.ts): the Closing line writing itself on at the top, the quiet "drag to spin us" hint under the Flyers once
 * the Confetti has burst (until her first spin), and the surface she drags to spin them.
 *
 * The drag surface exists only in the Celebration, and takes sideways drags only (`touch-action: pan-y`), so an up or
 * down swipe still scrolls the page, which is how she scrolls back. Everywhere else the Sky takes no pointer input.
 * On a laptop the left and right arrow keys spin them too.
 */
export default function Celebration({ timeline, spin }: { timeline: Timeline; spin: Spin }) {
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  /** In the Celebration right now (past the heart of the last Cloud), so the drag surface and the arrow keys are live. */
  const active = useRef(false);

  useEffect(() => {
    let spun = spunBefore();
    let shownActive: boolean | null = null;
    let shownHint: boolean | null = null;
    return subscribe((progress) => {
      const view = celebrationView(timeline.celebration, progress);
      active.current = view.inside;
      if (view.inside !== shownActive) {
        shownActive = view.inside;
        if (root.current) root.current.dataset.active = String(view.inside);
        // Leaving the Celebration mid-drag (she scrolled back with the other hand): let go.
        if (!view.inside) spin.release();
      }
      if (spin.spun && !spun) {
        spun = true;
        rememberSpun();
      }
      const showHint = view.written && !spun;
      if (showHint !== shownHint) {
        shownHint = showHint;
        hint.current?.classList.toggle("celebration-hint--on", showHint);
      }
    });
  }, [timeline, spin]);

  // Dragging: one finger or the mouse at a time. A vertical swipe is the browser's to scroll with, and it cancels the drag.
  useEffect(() => {
    const el = surface.current;
    if (!el) return;
    let pointer: number | null = null;
    let lastX = 0;
    const down = (e: PointerEvent) => {
      if (pointer !== null || !active.current) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      pointer = e.pointerId;
      lastX = e.clientX;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* Not capturable (already released): the drag still works while the pointer stays on the surface. */
      }
      spin.grab();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      spin.drag(e.clientX - lastX, el.clientWidth);
      lastX = e.clientX;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      spin.release();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("lostpointercapture", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("lostpointercapture", up);
    };
  }, [spin]);

  // The arrow keys, only in the Celebration (elsewhere they are the browser's).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!active.current || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      if (e.altKey || e.ctrlKey || e.metaKey || typing(e.target)) return;
      e.preventDefault();
      spin.nudge(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [spin]);

  return (
    <div className="celebration" ref={root} data-active="false" role="region" aria-label={LABEL}>
      <div className="celebration-drag" ref={surface} aria-hidden="true" />
      <div className="celebration-closing">
        <WriteOnText text={CLOSING_LINE} range={timeline.celebration.closing} maxWidthEm={CLOSING_LINE_AREA.wrapEm} align="center" />
      </div>
      <p className="celebration-hint" ref={hint} aria-hidden="true">
        drag to spin us <span className="celebration-hint-arrows">&harr;</span>
      </p>
    </div>
  );
}

/**
 * The Celebration for the plain list (no WebGL, or reduced motion): the Closing line in large handwriting above a
 * still picture of the Flyers standing upright. No Confetti, and nothing spins.
 */
export function CelebrationPlain() {
  return (
    <section className="celebration-plain" aria-label={LABEL}>
      <div className="celebration-plain-closing">
        <WriteOnText text={CLOSING_LINE} maxWidthEm={CLOSING_LINE_AREA.wrapEm} align="center" />
      </div>
      {/* Plain img: the Next image optimizer is not available with static export. */}
      <img
        className="celebration-plain-still"
        src={STILL.src}
        alt={STILL.alt}
        width={STILL.width}
        height={STILL.height}
        loading="lazy"
        decoding="async"
      />
    </section>
  );
}
