import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const FILM_DURATION_MS = 440;
const FILM_FPS = 15;
const FILM_TOTAL_STEPS = Math.round((FILM_DURATION_MS / 1000) * FILM_FPS);

interface FrameSnapshot {
  frameIdx: number;
  frameTag: string;
}

// The frame at the gate holds for two ticks before the next exposure settles.
// Keep the frame clock separate from page content so text never scrolls with the film.
export const FilmSpliceTransition: React.FC = () => {
  const location = useLocation();
  const { fxEnabled } = useBlog();
  const [snap, setSnap] = useState<FrameSnapshot | null>(null);
  const reducedMotion = useReducedMotion();

  const prevPathRef = useRef(location.pathname);
  const frameCounterRef = useRef(1);

  useEffect(() => {
    const changed = prevPathRef.current !== location.pathname;
    prevPathRef.current = location.pathname;
    if (!changed || !fxEnabled || reducedMotion) {
      setSnap(null);
      return;
    }

    frameCounterRef.current =
      frameCounterRef.current >= 36 ? 1 : frameCounterRef.current + 1;
    const frameTag = `${String(frameCounterRef.current).padStart(2, "0")}A`;
    const start = performance.now();
    let lastDrawnStep = 0;
    let rafId: number;
    setSnap({ frameIdx: 0, frameTag });

    const tick = (now: number) => {
      const raw = (now - start) / FILM_DURATION_MS;
      if (raw >= 1) {
        setSnap(null);
        return;
      }

      const step = Math.min(
        FILM_TOTAL_STEPS - 1,
        Math.max(0, Math.floor(raw * FILM_TOTAL_STEPS))
      );
      if (step !== lastDrawnStep) {
        lastDrawnStep = step;
        setSnap({
          frameIdx: step,
          frameTag,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafId);
  }, [location.pathname, fxEnabled, reducedMotion]);

  if (!snap || !fxEnabled || reducedMotion) return null;

  const { frameIdx, frameTag } = snap;
  return (
    <div
      aria-hidden="true"
      data-frame={frameIdx}
      className="film-gate pointer-events-none fixed inset-y-0 right-0 left-0 z-[65] overflow-hidden lg:left-[264px]"
    >
      <div className="film-print" />
      <div className="film-splice-band-static">
        <span>{frameTag}</span>
        <span>· ·　/　· – · ·　– – –　· · · –　·　/　– · – –　– – –　· · –</span>
        <span>35 MM</span>
      </div>
      <div className="film-edge" style={{ backgroundPositionY: -frameIdx * 9 }} />
    </div>
  );
};
