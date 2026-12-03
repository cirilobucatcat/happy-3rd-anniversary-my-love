"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Memory } from "@/content/memories";
import { subscribe } from "@/lib/scroll";
import { createStage, type Stage } from "@/lib/scene";
import type { Spin } from "@/lib/spin";
import type { Timeline } from "@/lib/timeline";

type Props = {
  memories: readonly Memory[];
  timeline: Timeline;
  /** Her spin in the Celebration, which the scene shows on the Flyers. */
  spin?: Spin;
  /** Called if WebGL turns out to be unavailable, so the page can fall back to the plain list. */
  onUnavailable: () => void;
  /** Holds the live Stage (null when there is none), for the `?debug` overlay's photo count. */
  stageRef?: RefObject<Stage | null>;
};

/** After this many fresh Stages in a row that also lost their context for good, give up and show the plain list. */
const MAX_REBUILDS = 2;
/** A rebuilt Stage that has kept its context this long (milliseconds) counts as healthy. */
const HEALTHY_AFTER_MS = 30_000;

/**
 * The fixed, transparent WebGL layer: Clouds, Memories and the Flyers (and in the Celebration, the Flyers standing
 * with the Confetti). Browser only (Experience loads it with ssr: false). It takes no pointer input, so the canvas
 * never gets in the way of scrolling; the Celebration's drag surface is a page element of its own (components/Celebration.tsx).
 */
export default function SkyCanvas({ memories, timeline, spin, onUnavailable, stageRef }: Props) {
  const host = useRef<HTMLDivElement>(null);
  // How many times in a row the browser took the WebGL context and never gave it back, so a new Stage was made. A new
  // Stage that keeps its context for HEALTHY_AFTER_MS resets it, so losses hours apart never add up to the plain list.
  const failures = useRef(0);
  // Changing this re-runs the effect below, which disposes the dead Stage and builds a fresh one.
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const stage = createStage(el, {
      memories,
      timeline,
      spin,
      onContextFailed: () => {
        if (failures.current < MAX_REBUILDS) {
          failures.current += 1;
          setGeneration((g) => g + 1);
        } else {
          onUnavailable();
        }
      },
    });
    if (!stage) {
      onUnavailable();
      return;
    }
    if (stageRef) stageRef.current = stage;
    const healthy = window.setTimeout(() => {
      failures.current = 0;
    }, HEALTHY_AFTER_MS);

    const resize = () => stage.resize(el.clientWidth, el.clientHeight);
    resize();
    // Watching the element (not the window) also catches the phone toolbar collapsing.
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    const unsubscribe = subscribe((progress, dt) => stage.update(progress, dt));

    return () => {
      window.clearTimeout(healthy);
      unsubscribe();
      observer.disconnect();
      if (stageRef?.current === stage) stageRef.current = null;
      stage.dispose();
    };
  }, [memories, timeline, spin, onUnavailable, stageRef, generation]);

  return <div ref={host} className="stage" aria-hidden="true" />;
}
