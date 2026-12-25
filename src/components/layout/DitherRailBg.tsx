import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "../../types/blog";

/**
 * Procedural 1-bit Bayer-dithered monochrome signal texture inspired by
 * Z.A.T.O.'s left main_menu.png rail. Adapts cleanly to both darkroom noir
 * and light archival paper themes. Zero blur, zero copyrighted assets.
 */
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

interface DitherRailBgProps {
  themeMode: ThemeMode;
}

export const DitherRailBg: React.FC<DitherRailBgProps> = ({ themeMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const w = 132;
    const h = 420;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = ctx.createImageData(w, h);
    const data = img.data;

    let seed = 19860426;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const isLight = themeMode === "light";
    // Light mode: warm archival paper base (#f3f1eb) with subtle graphite stipple (#cbc7bc)
    // Dark mode: pitch black base (#000000) with subtle monochrome stipple (#3e3e3e)
    const bgR = isLight ? 243 : 0;
    const bgG = isLight ? 241 : 0;
    const bgB = isLight ? 235 : 0;
    const dotR = isLight ? 196 : 62;
    const dotG = isLight ? 192 : 62;
    const dotB = isLight ? 182 : 62;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx1 = (x - w * 0.45) / (w * 0.34);
        const dy1 = (y - h * 0.14) / (w * 0.34);
        const r1 = Math.hypot(dx1, dy1);
        const ring1 = Math.exp(-Math.pow((r1 - 0.72) * 3.4, 2));

        const dx2 = (x - w * 0.42) / (w * 0.36);
        const dy2 = (y - h * 0.84) / (w * 0.38);
        const r2 = Math.hypot(dx2, dy2);
        const ring2 = Math.exp(-Math.pow((r2 - 0.68) * 3.0, 2));

        let bars = 0;
        if (x > w * 0.42 && x < w * 0.88 && y > h * 0.32 && y < h * 0.66) {
          const band = Math.sin((y - h * 0.32) * 0.12);
          const col = Math.sin((x - w * 0.42) * 0.16);
          if (band > 0.15 && col > -0.1) {
            bars = 0.58 * band;
          }
        }

        const wave = 0.08 * Math.max(0, Math.sin(y * 0.045 + x * 0.03));

        const intensity = Math.min(
          1,
          Math.max(0, ring1 * 0.62 + ring2 * 0.62 + bars + wave + (rand() - 0.5) * 0.24)
        );

        const threshold = (BAYER_4X4[y & 3][x & 3] + 0.5) / 16;
        const on = intensity > threshold;

        const idx = (y * w + x) * 4;
        data[idx] = on ? dotR : bgR;
        data[idx + 1] = on ? dotG : bgG;
        data[idx + 2] = on ? dotB : bgB;
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(img, 0, 0);
  }, [themeMode]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
        themeMode === "light" ? "opacity-75" : "opacity-55"
      }`}
      style={{ imageRendering: "pixelated" }}
    />
  );
};
