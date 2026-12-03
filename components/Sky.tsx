"use client";

import { useEffect, useMemo, useRef } from "react";
import { celebrationView } from "@/lib/celebration";
import { skyLayers, skyStopsOf, stackedOpacities } from "@/lib/sky";
import { subscribe } from "@/lib/scroll";
import type { Timeline } from "@/lib/timeline";

/**
 * Deterministic star field. Integer-only maths (mulberry32) and rounded output, so the
 * server and the browser render byte-identical markup (no hydration mismatch).
 */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

const STARS = (() => {
  const rand = mulberry32(2027);
  return Array.from({ length: 70 }, () => ({
    left: round(rand() * 100),
    top: round(rand() * 70),
    size: round(1.5 + rand() * 2.5),
    delay: round(rand() * 4),
  }));
})();

type LayerKey = "dawn" | "day" | "sunset" | "rose" | "stars" | "blush";

/**
 * The Sky's colour: four gradient layers that cross-fade (opacity only) as she scrolls, following the Chapters (see
 * `skyStopsOf`), and stars at the end. The Clouds are not here: they live in the 3D scene (components/SkyCanvas.tsx).
 * Over them all, the Celebration's plain light-blush backdrop, which takes the Sky's place in one step at the heart of
 * the last Cloud, while the Cloud covers the whole screen (lib/celebration.ts).
 */
export default function Sky({ timeline }: { timeline: Timeline }) {
  const stops = useMemo(() => skyStopsOf(timeline), [timeline]);
  const layers = useRef<Record<LayerKey, HTMLDivElement | null>>({
    dawn: null,
    day: null,
    sunset: null,
    rose: null,
    stars: null,
    blush: null,
  });

  useEffect(() => {
    return subscribe((progress) => {
      const weights = skyLayers(progress, stops);
      const inside = celebrationView(timeline.celebration, progress).inside;
      // In the Celebration the stars stop too (the blush covers them), so they are not twinkling unseen.
      const opacity = { ...stackedOpacities(weights), stars: inside ? 0 : weights.stars, blush: inside ? 1 : 0 };
      for (const key of ["dawn", "day", "sunset", "rose", "stars", "blush"] as const) {
        const el = layers.current[key];
        if (el) el.style.opacity = String(opacity[key]);
      }
    });
  }, [stops, timeline]);

  return (
    <div className="sky" aria-hidden="true">
      <div className="sky-layer sky-dawn" ref={(el) => { layers.current.dawn = el; }} />
      <div className="sky-layer sky-day" ref={(el) => { layers.current.day = el; }} style={{ opacity: 0 }} />
      <div className="sky-layer sky-sunset" ref={(el) => { layers.current.sunset = el; }} style={{ opacity: 0 }} />
      <div className="sky-layer sky-rose" ref={(el) => { layers.current.rose = el; }} style={{ opacity: 0 }} />
      <div className="stars" ref={(el) => { layers.current.stars = el; }} style={{ opacity: 0 }}>
        {STARS.map((s, i) => (
          <span
            key={i}
            className="star"
            style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
          />
        ))}
      </div>
      <div className="sky-layer sky-blush" ref={(el) => { layers.current.blush = el; }} style={{ opacity: 0 }} />
    </div>
  );
}
