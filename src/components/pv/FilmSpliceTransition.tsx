import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const FILM_DURATION_MS = 440;
const FILM_FPS = 15;
const FILM_BAND_HEIGHT = 54;
const FILM_VEIL_ALPHA = 0.34;
const FILM_TOTAL_STEPS = Math.max(
  3,
  Math.round((FILM_DURATION_MS / 1000) * FILM_FPS)
);

interface FrameSnapshot {
  progress: number; // 0..1 across full visible screen travel
  frameIdx: number;
  frameTag: string;
}

function filmMechanicalCurve(t: number): number {
  const smooth = t * t * (3 - 2 * t);
  return t * 0.78 + smooth * 0.22;
}

/**
 * Quiet, physical 35mm celluloid film-advance transition on route changes.
 * Tuned classic preset: 440ms @ 15fps stepped frame cadence, 54px matte band,
 * bottom-to-top roll with muted 20px sprocket margins and subtle darkroom veil.
 */
export const FilmSpliceTransition: React.FC = () => {
  const location = useLocation();
  const { fxEnabled, themeMode } = useBlog();
  const [snap, setSnap] = useState<FrameSnapshot | null>(null);
  const reducedMotion = useReducedMotion();

  const prevPathRef = useRef(location.pathname);
  const frameCounterRef = useRef(1);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (!fxEnabled || reducedMotion) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setSnap(null);
    }
  }, [fxEnabled, reducedMotion]);

  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;

    if (!fxEnabled || reducedMotion) return;

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    frameCounterRef.current =
      frameCounterRef.current >= 36 ? 1 : frameCounterRef.current + 1;
    const frameTag = `${String(frameCounterRef.current).padStart(2, "0")}A`;
    const start = performance.now();
    let lastDrawnStep = -1;

    const tick = (now: number) => {
      const raw = (now - start) / FILM_DURATION_MS;
      if (raw >= 1) {
        setSnap(null);
        rafRef.current = null;
        return;
      }

      const step = Math.min(
        FILM_TOTAL_STEPS - 1,
        Math.floor(raw * FILM_TOTAL_STEPS)
      );
      if (step !== lastDrawnStep) {
        lastDrawnStep = step;
        const quantized = step / Math.max(1, FILM_TOTAL_STEPS - 1);
        setSnap({
          progress: filmMechanicalCurve(quantized),
          frameIdx: step,
          frameTag,
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [location.pathname, fxEnabled, reducedMotion]);

  if (!snap || !fxEnabled || reducedMotion) return null;

  const p = snap.progress;
  const isLight = themeMode === "light";
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;

  const startY = vh - FILM_BAND_HEIGHT;
  const bandY = Math.round(startY * (1 - p));

  const edgeOpacity = p > 0.8 ? Math.max(0.25, (1 - p) / 0.2) : 0.9;
  const edgeShiftPx = -Math.round(p * 72);
  const veilOpacity = Math.max(0, (1 - p) * FILM_VEIL_ALPHA);

  const grainX = (snap.frameIdx * 37) % 120;
  const grainY = (snap.frameIdx * 53) % 120;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-0 right-0 left-0 z-[65] overflow-hidden lg:left-[264px]"
    >
      {/* Darkroom shutter exposure dim */}
      <div
        className="absolute inset-0"
        style={{
          backgroundColor: isLight ? "rgb(235, 232, 224)" : "rgb(6, 7, 9)",
          opacity: veilOpacity,
        }}
      />

      {/* Left & Right matte 35mm sprocket margins */}
      <div
        className="film-gate-edge-static film-gate-edge-left absolute top-0 bottom-0 left-0 w-[20px]"
        style={{
          opacity: edgeOpacity,
          transform: `translateY(${edgeShiftPx}px)`,
        }}
      />
      <div
        className="film-gate-edge-static film-gate-edge-right absolute top-0 bottom-0 right-0 w-[20px]"
        style={{
          opacity: edgeOpacity,
          transform: `translateY(${edgeShiftPx}px)`,
        }}
      >
        <span className="film-edge-mark font-zato-mono">{snap.frameTag}</span>
      </div>

      {/* Silent matte celluloid inter-frame gap */}
      <div
        className="film-splice-band-static absolute right-0 left-0"
        style={{
          top: 0,
          height: `${FILM_BAND_HEIGHT}px`,
          opacity: 0.96,
          transform: `translateY(${bandY}px)`,
          backgroundPosition: `${grainX}px ${grainY}px`,
        }}
      />
    </div>
  );
};
