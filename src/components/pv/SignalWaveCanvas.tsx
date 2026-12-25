import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "../../types/blog";
import { useReducedMotion } from "../../hooks/useReducedMotion";

interface SignalWaveCanvasProps {
  themeMode: ThemeMode;
  enabled: boolean;
  className?: string;
}

const PIXEL_SIZE = 3; // Unified 3x3 screen-pixel grid matching PanelkaSkyline & SnowDustCanvas
const FRAME_INTERVAL_MS = 1000 / 15; // Strict 15fps stepped cadence (~66.7ms)

/**
 * Crisp pixel-art strict sine wave oscilloscope at 15fps.
 * Pure mathematical sine functions: y(x, t) = cy + A * sin(k * x + ω * t + φ)
 * rendered onto an integer low-res pixel buffer with nearest-neighbor scaling.
 */
export const SignalWaveCanvas: React.FC<SignalWaveCanvasProps> = ({
  themeMode,
  enabled,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let pw = 1;
    let ph = 1;
    const isLight = themeMode === "light";
    let frame = !enabled || reducedMotion ? 6 : 0;
    let rafId = 0;

    const drawPixelSine = (
      cy: number,
      amp: number,
      k: number,
      phaseShift: number,
      color: string
    ) => {
      ctx.fillStyle = color;
      let prevY: number | null = null;
      for (let x = 0; x < pw; x++) {
        const y = Math.round(cy + amp * Math.sin(k * x + phaseShift));
        if (prevY === null) {
          ctx.fillRect(x, y, 1, 1);
        } else if (Math.abs(y - prevY) <= 1) {
          ctx.fillRect(x, y, 1, 1);
        } else {
          const y0 = Math.min(prevY, y);
          const y1 = Math.max(prevY, y);
          ctx.fillRect(x, y0, 1, y1 - y0 + 1);
        }
        prevY = y;
      }
    };

    const draw = (f: number) => {
      ctx.clearRect(0, 0, pw, ph);
      const t = f * 0.14;
      const cy = Math.floor(ph * 0.44);

      // Subtle 1px pixel horizontal zero-axis + evenly spaced ticks
      ctx.fillStyle = isLight
        ? "rgba(24, 27, 31, 0.1)"
        : "rgba(220, 226, 232, 0.08)";
      for (let x = 0; x < pw; x += 2) {
        ctx.fillRect(x, cy, 1, 1);
      }
      for (let x = 8; x < pw; x += 24) {
        ctx.fillRect(x, cy - 1, 1, 3);
      }

      // 3 strict mathematical sine waves: y = cy + A * sin(k * x + ω * t + φ)
      drawPixelSine(
        cy,
        ph * 0.16,
        0.048,
        t * 0.65 + 2.4,
        isLight ? "rgba(58, 86, 114, 0.28)" : "rgba(149, 181, 212, 0.26)"
      );
      drawPixelSine(
        cy,
        ph * 0.22,
        0.036,
        -t * 0.9 + 1.1,
        isLight ? "rgba(140, 99, 28, 0.36)" : "rgba(217, 167, 92, 0.38)"
      );
      drawPixelSine(
        cy,
        ph * 0.28,
        0.028,
        t * 1.15,
        isLight ? "rgba(20, 24, 28, 0.42)" : "rgba(232, 236, 240, 0.42)"
      );
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(32, Math.floor(rect.width / PIXEL_SIZE));
      const nextH = Math.max(24, Math.floor(rect.height / PIXEL_SIZE));
      if (nextW === pw && nextH === ph && canvas.width === nextW && canvas.height === nextH) {
        return;
      }
      pw = nextW;
      ph = nextH;
      canvas.width = pw;
      canvas.height = ph;
      ctx.imageSmoothingEnabled = false;
      draw(frame);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (!enabled || reducedMotion) {
      draw(frame);
      return () => observer.disconnect();
    }

    let lastTick = 0;
    const loop = (ts: number) => {
      if (ts - lastTick >= FRAME_INTERVAL_MS) {
        lastTick = ts;
        frame += 1;
        draw(frame);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    draw(frame);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [themeMode, enabled, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ imageRendering: "pixelated" }}
    />
  );
};
