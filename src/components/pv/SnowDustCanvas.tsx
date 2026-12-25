import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "../../types/blog";
import { useReducedMotion } from "../../hooks/useReducedMotion";

interface SnowDustCanvasProps {
  themeMode: ThemeMode;
  enabled: boolean;
  density?: number;
  className?: string;
}

interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
}

const PIXEL_SIZE = 3; // Same crisp 3x3 pixel grid as PanelkaSkyline & SignalWaveCanvas
const FRAME_INTERVAL_MS = 1000 / 15; // Unified 15fps stepped cadence

/**
 * Crisp 15fps pixel-art snowfall specks aligned to the 3x3 logical pixel grid.
 */
export const SnowDustCanvas: React.FC<SnowDustCanvasProps> = ({
  themeMode,
  enabled,
  density = 32,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let pw = 1;
    let ph = 1;

    // Seed flakes in normalized [0, 1) coordinates so resizing always preserves them cleanly
    const flakes: Flake[] = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: -0.09 - Math.random() * 0.16,
      vy: 0.18 + Math.random() * 0.32,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    const isLight = themeMode === "light";
    const drawFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, pw, ph);
      for (const f of flakes) {
        if (advance) {
          f.x += f.vx / Math.max(1, pw);
          f.y += f.vy / Math.max(1, ph);
          if (f.y > 1.02) {
            f.y = -0.02;
            f.x = Math.random();
          }
          if (f.x < -0.02) {
            f.x = 1.02;
          }
        }
        ctx.fillStyle = isLight
          ? `rgba(42, 38, 32, ${f.alpha * 0.45})`
          : `rgba(235, 240, 245, ${f.alpha})`;
        ctx.fillRect(Math.floor(f.x * pw), Math.floor(f.y * ph), 1, 1);
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(24, Math.floor(rect.width / PIXEL_SIZE));
      const nextH = Math.max(24, Math.floor(rect.height / PIXEL_SIZE));
      if (nextW === pw && nextH === ph && canvas.width === nextW && canvas.height === nextH) {
        return;
      }
      pw = nextW;
      ph = nextH;
      canvas.width = pw;
      canvas.height = ph;
      ctx.imageSmoothingEnabled = false;
      drawFrame(false);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (!enabled || reducedMotion) {
      drawFrame(false);
      return () => observer.disconnect();
    }

    let lastTick = 0;
    const loop = (ts: number) => {
      if (ts - lastTick >= FRAME_INTERVAL_MS) {
        lastTick = ts;
        drawFrame(true);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    drawFrame(false);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [themeMode, enabled, density, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ imageRendering: "pixelated" }}
    />
  );
};
