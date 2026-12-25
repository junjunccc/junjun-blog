import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "../../types/blog";

interface SignalWaveCanvasProps {
  themeMode: ThemeMode;
  enabled: boolean;
  className?: string;
}

/**
 * Inspired directly by Z.A.T.O. PV 00:05-00:06:
 * Flowing hairline oscilloscope sine waves converging into a subtle
 * chromatic-split central ring on pitch black (or graphite on archival paper).
 */
export const SignalWaveCanvas: React.FC<SignalWaveCanvasProps> = ({
  themeMode,
  enabled,
  className = "",
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0.72, y: 0.5, active: false });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = 1;
    let height = 1;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const parent = canvas.parentElement;
    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current = {
        x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
        active: true,
      };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };
    parent?.addEventListener("mousemove", onMove);
    parent?.addEventListener("mouseleave", onLeave);

    const isLight = themeMode === "light";
    let phase = 0;
    let smoothY = 0.5;
    let rafId = 0;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      const targetY = pointerRef.current.active ? pointerRef.current.y : 0.5;
      smoothY += (targetY - smoothY) * 0.06;

      const cx = width * 0.76;
      const cy = height * (0.46 + (smoothY - 0.5) * 0.14);
      const baseR = Math.min(width, height) * 0.24;

      // 3 subtle flowing oscilloscope waves (PV 00:05-00:06)
      const waves = [
        { amp: height * 0.14, freq: 0.011, speed: 1.0, alpha: isLight ? 0.18 : 0.22, offset: 0 },
        { amp: height * 0.1, freq: 0.014, speed: -0.72, alpha: isLight ? 0.13 : 0.15, offset: 1.9 },
        { amp: height * 0.07, freq: 0.018, speed: 0.55, alpha: isLight ? 0.09 : 0.11, offset: 3.7 },
      ];

      for (const wv of waves) {
        ctx.beginPath();
        for (let x = 0; x <= width; x += 4) {
          // Gently pull wave toward the convergence ring center
          const dx = (x - cx) / (width * 0.45);
          const env = 0.35 + 0.65 * Math.exp(-dx * dx * 0.9);
          const y =
            cy +
            Math.sin(x * wv.freq + t * wv.speed + wv.offset) * wv.amp * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = isLight
          ? `rgba(28, 28, 28, ${wv.alpha})`
          : `rgba(235, 235, 235, ${wv.alpha})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Converging elliptical rings with subtle RGB chromatic edge split (PV 00:06)
      const rings = [
        { rx: baseR * 1.06, ry: baseR * 0.94, rot: t * 0.18, dx: -1.4, color: isLight ? "rgba(44, 108, 148, 0.28)" : "rgba(75, 210, 255, 0.32)" },
        { rx: baseR * 0.98, ry: baseR * 1.05, rot: -t * 0.15, dx: 1.4, color: isLight ? "rgba(176, 46, 46, 0.25)" : "rgba(235, 70, 90, 0.3)" },
        { rx: baseR, ry: baseR * 0.96, rot: t * 0.09, dx: 0, color: isLight ? "rgba(24, 24, 24, 0.32)" : "rgba(245, 245, 245, 0.38)" },
      ];

      for (const r of rings) {
        ctx.beginPath();
        ctx.ellipse(cx + r.dx, cy, Math.max(8, r.rx), Math.max(8, r.ry), r.rot, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    };

    if (!enabled || reducedMotion) {
      draw(0.8);
      return () => {
        observer.disconnect();
        parent?.removeEventListener("mousemove", onMove);
        parent?.removeEventListener("mouseleave", onLeave);
      };
    }

    const tick = () => {
      phase += 0.018;
      draw(phase);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      parent?.removeEventListener("mousemove", onMove);
      parent?.removeEventListener("mouseleave", onLeave);
    };
  }, [themeMode, enabled]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
};
