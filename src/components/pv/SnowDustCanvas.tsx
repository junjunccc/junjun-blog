import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "../../types/blog";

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
  size: number;
  alpha: number;
}

/**
 * Sharp 1px-2px square snowfall / film dust specks inspired by Z.A.T.O.'s
 * snowblossom.rpyc and PV 00:56 title card. Low particle count, zero blur.
 */
export const SnowDustCanvas: React.FC<SnowDustCanvasProps> = ({
  themeMode,
  enabled,
  density = 32,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const flakes: Flake[] = Array.from({ length: density }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: -0.18 - Math.random() * 0.35,
      vy: 0.35 + Math.random() * 0.75,
      size: Math.random() > 0.72 ? 2 : 1,
      alpha: 0.22 + Math.random() * 0.55,
    }));

    const isLight = themeMode === "light";
    const drawFrame = (advance: boolean) => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        if (advance) {
          f.x += f.vx;
          f.y += f.vy;
          if (f.y > height + 4) {
            f.y = -4;
            f.x = Math.random() * width;
          }
          if (f.x < -4) {
            f.x = width + 4;
          }
        }
        ctx.fillStyle = isLight
          ? `rgba(42, 38, 32, ${f.alpha * 0.5})`
          : `rgba(240, 240, 240, ${f.alpha})`;
        ctx.fillRect(Math.floor(f.x), Math.floor(f.y), f.size, f.size);
      }
    };

    if (!enabled || reducedMotion) {
      drawFrame(false);
      return () => observer.disconnect();
    }

    // Throttle to ~24fps analog film cadence for authentic Z.A.T.O. rhythm & low CPU
    let lastTick = 0;
    const loop = (ts: number) => {
      if (ts - lastTick >= 42) {
        lastTick = ts;
        drawFrame(true);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [themeMode, enabled, density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      style={{ imageRendering: "pixelated" }}
    />
  );
};
