import React, { useEffect, useRef } from "react";
import type { ThemeMode } from "../../types/blog";
import { useReducedMotion } from "../../hooks/useReducedMotion";

interface PanelkaSkylineProps {
  themeMode: ThemeMode;
  fxEnabled?: boolean;
}

const PIXEL_SIZE = 3; // Exact same 3x3 pixel grid as SignalWaveCanvas & SnowDustCanvas
const FRAME_INTERVAL_MS = 1000 / 15; // Unified 15fps stepped cadence

interface BlockBlueprint {
  relX: number; // 0..1 across width
  w: number; // logical pixels
  h: number; // logical pixels
  cols: number;
  rows: number;
  stairCol: number;
  antennas: number[];
  lit: readonly (readonly [number, number, "warm" | "cold" | "dim"])[];
}

const BLOCK_BLUEPRINTS: BlockBlueprint[] = [
  {
    relX: 0.01,
    w: 38,
    h: 48,
    cols: 5,
    rows: 7,
    stairCol: 2,
    antennas: [10],
    lit: [
      [0, 2, "warm"],
      [4, 4, "cold"],
      [1, 5, "dim"],
    ],
  },
  {
    relX: 0.13,
    w: 50,
    h: 64,
    cols: 7,
    rows: 9,
    stairCol: 3,
    antennas: [14, 38],
    lit: [
      [1, 1, "warm"],
      [5, 2, "dim"],
      [4, 4, "warm"],
      [0, 6, "cold"],
      [6, 7, "warm"],
    ],
  },
  {
    relX: 0.29,
    w: 32,
    h: 44,
    cols: 4,
    rows: 6,
    stairCol: -1,
    antennas: [],
    lit: [
      [1, 2, "cold"],
      [2, 4, "warm"],
    ],
  },
  {
    relX: 0.4,
    w: 44,
    h: 58,
    cols: 6,
    rows: 8,
    stairCol: 2,
    antennas: [32],
    lit: [
      [0, 2, "warm"],
      [4, 2, "warm"],
      [3, 5, "cold"],
      [5, 6, "dim"],
    ],
  },
  {
    relX: 0.54,
    w: 54,
    h: 68,
    cols: 7,
    rows: 10,
    stairCol: 3,
    antennas: [12, 42],
    lit: [
      [1, 2, "warm"],
      [5, 1, "cold"],
      [4, 4, "warm"],
      [2, 6, "dim"],
      [6, 7, "warm"],
      [0, 8, "cold"],
    ],
  },
  {
    relX: 0.71,
    w: 40,
    h: 50,
    cols: 5,
    rows: 7,
    stairCol: 2,
    antennas: [26],
    lit: [
      [1, 2, "warm"],
      [4, 4, "cold"],
      [0, 5, "warm"],
    ],
  },
  {
    relX: 0.84,
    w: 48,
    h: 60,
    cols: 6,
    rows: 9,
    stairCol: 3,
    antennas: [16, 36],
    lit: [
      [1, 1, "warm"],
      [4, 3, "dim"],
      [2, 5, "warm"],
      [5, 7, "cold"],
    ],
  },
];

// Lonely windows that occasionally snap on/off discretely
const TRANSIENT_WINDOWS: readonly (readonly [number, number, number, "warm" | "cold"])[] = [
  [1, 2, 5, "warm"],
  [4, 5, 3, "cold"],
  [6, 0, 4, "warm"],
  [3, 1, 6, "warm"],
  [5, 3, 1, "cold"],
  [4, 1, 8, "warm"],
];

/**
 * Pure pixel-art Post-Soviet / Eastern European Panelka microdistrict skyline.
 * Drawn onto a crisp low-res integer pixel buffer (3x3 screen pixels) with:
 * - Distant Brezhnevka blocks + ТЭЦ heating-plant chimney with blinking beacon & stepped pixel smoke
 * - True 1px pixel-stepped catenary utility wires
 * - Foreground precast concrete Panelka facades with checkerboard dithering,
 *   slab seams, vertical stairwell slits, snow-dusted parapets, Yagi antennas,
 *   and discrete lonely lit apartment windows.
 */
export const PanelkaSkyline: React.FC<PanelkaSkylineProps> = ({
  themeMode,
  fxEnabled = true,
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
    let currentFrame = 0;

    const isLight = themeMode === "light";
    const pal = {
      skyDither: isLight ? "#e5e2d9" : "#0d1015",
      farFill: isLight ? "#dedad0" : "#0c1015",
      farEdge: isLight ? "#c6c2b6" : "#181f28",
      blockFill: isLight ? "#d4d0c5" : "#11161c",
      blockShadow: isLight ? "#cac6ba" : "#0c1015",
      blockEdge: isLight ? "#9f9a8e" : "#28313c",
      seam: isLight ? "#bfbbb0" : "#192029",
      snow: isLight ? "#f6f4ee" : "#788390",
      stair: isLight ? "#b4afa3" : "#1e2630",
      darkWin: isLight ? "#c2beb2" : "#161c24",
      wire: isLight ? "rgba(96, 92, 84, 0.45)" : "rgba(70, 82, 96, 0.55)",
      beaconOn: isLight ? "#a82b2b" : "#d94e4e",
      beaconOff: isLight ? "#b89696" : "#3d1e20",
      smoke: isLight ? "rgba(120, 116, 108, 0.35)" : "rgba(130, 142, 156, 0.25)",
      warm: isLight ? "#996c1f" : "#d9a75c",
      cold: isLight ? "#44627f" : "#6f91b3",
      dim: isLight ? "#7a6a4d" : "#7a643f",
    };

    const drawPixelWire = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      sag: number
    ) => {
      ctx.fillStyle = pal.wire;
      const steps = Math.max(1, Math.abs(x1 - x0));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(x0 + (x1 - x0) * t);
        const y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
        ctx.fillRect(x, y, 1, 1);
      }
    };

    const draw = (frame: number) => {
      ctx.clearRect(0, 0, pw, ph);

      // Subtle 1px Bayer pixel-dithered winter cloud band at top
      ctx.fillStyle = pal.skyDither;
      for (let y = 0; y < Math.min(14, ph); y++) {
        for (let x = 0; x < pw; x++) {
          if (y < 6 && (x + y) % 2 === 0) ctx.fillRect(x, y, 1, 1);
          else if (y < 12 && x % 4 === (y % 2) * 2) ctx.fillRect(x, y, 1, 1);
        }
      }

      // 1. Distant Brezhnevka blocks + industrial chimney (ТЭЦ)
      const farBlocks = [
        [0.06, 30, 54],
        [0.23, 36, 58],
        [0.45, 34, 52],
        [0.64, 38, 62],
        [0.88, 34, 50],
      ] as const;

      for (const [rx, fw, fh] of farBlocks) {
        const fx = Math.floor(pw * rx);
        const fy = ph - Math.min(fh, ph - 8);
        ctx.fillStyle = pal.farFill;
        ctx.fillRect(fx, fy, fw, ph - fy);
        ctx.fillStyle = pal.farEdge;
        ctx.fillRect(fx, fy, fw, 1);
        ctx.fillRect(fx, fy, 1, ph - fy);
        ctx.fillRect(fx + fw - 1, fy, 1, ph - fy);
      }

      // Distant industrial heating-plant chimney with pixel red-white stripes & smoke
      const chimX = Math.floor(pw * 0.44);
      const chimTop = Math.max(5, ph - 72);
      for (let y = chimTop; y < ph - 20; y++) {
        const progress = (y - chimTop) / Math.max(1, ph - 20 - chimTop);
        const halfW = 1 + Math.floor(progress * 2.2);
        const stripe = y >= chimTop + 4 && y <= chimTop + 13 && (y - chimTop) % 4 < 2;
        ctx.fillStyle = stripe ? pal.beaconOn : pal.farFill;
        ctx.fillRect(chimX - halfW, y, halfW * 2 + 1, 1);
        ctx.fillStyle = pal.farEdge;
        ctx.fillRect(chimX - halfW, y, 1, 1);
        ctx.fillRect(chimX + halfW, y, 1, 1);
      }
      // Blinking 1px red aviation warning light (~every 1.4s on 15fps clock)
      const beaconLit = Math.floor(frame / 21) % 2 === 0;
      ctx.fillStyle = beaconLit ? pal.beaconOn : pal.beaconOff;
      ctx.fillRect(chimX, chimTop - 1, 1, 1);

      // Slow drifting pixel chimney smoke (updates every 4 frames @ 15fps -> ~3.7fps)
      const smokePhase = Math.floor(frame / 4);
      ctx.fillStyle = pal.smoke;
      for (let s = 0; s < 7; s++) {
        const age = (smokePhase + s * 5) % 34;
        const sx = chimX + 1 + Math.floor(age * 0.85);
        const sy = chimTop - 2 - Math.floor(age * 0.28) + ((s + age) % 2 === 0 ? 0 : -1);
        if (sy >= 0 && sx < pw) {
          const sw = age > 12 ? 2 : 1;
          ctx.fillRect(sx, sy, sw, 1);
          if (age > 6 && age < 24) ctx.fillRect(sx + 1, sy - 1, 1, 1);
        }
      }

      // 2. Pixel-stepped overhead utility wires
      const roofPoints: [number, number][] = [];
      for (const bp of BLOCK_BLUEPRINTS) {
        const bx = Math.floor(pw * bp.relX);
        const bh = Math.min(bp.h, Math.max(26, ph - 10));
        const by = ph - bh;
        roofPoints.push([bx + Math.floor(bp.w * 0.5), by - 4]);
      }
      drawPixelWire(0, Math.floor(ph * 0.28), roofPoints[1][0], roofPoints[1][1], 6);
      drawPixelWire(roofPoints[1][0], roofPoints[1][1], roofPoints[4][0], roofPoints[4][1], 8);
      drawPixelWire(roofPoints[4][0], roofPoints[4][1], roofPoints[6][0], roofPoints[6][1], 7);
      drawPixelWire(roofPoints[6][0], roofPoints[6][1], pw - 1, Math.floor(ph * 0.24), 5);

      // Determine transient blinking windows (~every 3.2s)
      const winTick = Math.floor(frame / 48);
      const activeTransient = new Set<string>();
      const tA = TRANSIENT_WINDOWS[winTick % TRANSIENT_WINDOWS.length];
      const tB = TRANSIENT_WINDOWS[(winTick + 3) % TRANSIENT_WINDOWS.length];
      activeTransient.add(`${tA[0]}:${tA[1]},${tA[2]}`);
      if (winTick % 2 === 0) activeTransient.add(`${tB[0]}:${tB[1]},${tB[2]}`);
      const transientKind = new Map<string, "warm" | "cold">();
      for (const [bi, c, r, k] of TRANSIENT_WINDOWS) {
        transientKind.set(`${bi}:${c},${r}`, k);
      }

      // 3. Foreground prefabricated concrete Panelka blocks
      BLOCK_BLUEPRINTS.forEach((b, bi) => {
        const bx = Math.floor(pw * b.relX);
        const bh = Math.min(b.h, Math.max(26, ph - 10));
        const by = ph - bh;

        // Main concrete silhouette
        ctx.fillStyle = pal.blockFill;
        ctx.fillRect(bx, by, b.w, bh);

        // 1px checkerboard pixel-art weathering shadow along right concrete edge
        ctx.fillStyle = pal.blockShadow;
        for (let y = by + 2; y < ph; y++) {
          for (let dx = 0; dx < 5; dx++) {
            const x = bx + b.w - 2 - dx;
            if (dx < 2 || (x + y) % 2 === 0) {
              ctx.fillRect(x, y, 1, 1);
            }
          }
        }

        // Crisp 1px architectural outline
        ctx.fillStyle = pal.blockEdge;
        ctx.fillRect(bx, by, b.w, 1);
        ctx.fillRect(bx, by, 1, bh);
        ctx.fillRect(bx + b.w - 1, by, 1, bh);

        // Rooftop elevator bulkhead
        const hutW = Math.max(6, Math.floor(b.w * 0.26));
        ctx.fillStyle = pal.blockFill;
        ctx.fillRect(bx + 4, by - 3, hutW, 3);
        ctx.fillStyle = pal.blockEdge;
        ctx.fillRect(bx + 4, by - 3, hutW, 1);
        ctx.fillRect(bx + 4, by - 3, 1, 3);
        ctx.fillRect(bx + 4 + hutW - 1, by - 3, 1, 3);

        // 1px winter frost/snow cap on parapet & elevator roof
        ctx.fillStyle = pal.snow;
        ctx.fillRect(bx + 1, by, b.w - 2, 1);
        ctx.fillRect(bx + 5, by - 3, hutW - 2, 1);

        // Pixel Yagi TV antennas
        ctx.fillStyle = pal.blockEdge;
        for (const ax of b.antennas) {
          const x = bx + ax;
          ctx.fillRect(x, by - 8, 1, 8);
          ctx.fillRect(x - 3, by - 6, 7, 1);
          ctx.fillRect(x - 2, by - 4, 5, 1);
        }

        // Precast concrete panel seams + pixel windows
        const padX = 3;
        const padY = 4;
        const innerW = b.w - padX * 2;
        const innerH = bh - padY - 2;
        const cellW = innerW / b.cols;
        const cellH = innerH / b.rows;

        ctx.fillStyle = pal.seam;
        for (let c = 1; c < b.cols; c++) {
          const sx = bx + padX + Math.round(c * cellW);
          ctx.fillRect(sx, by + 2, 1, bh - 2);
        }
        for (let r = 1; r < b.rows; r++) {
          const sy = by + padY + Math.round(r * cellH);
          ctx.fillRect(bx + 1, sy, b.w - 2, 1);
        }

        const litMap = new Map<string, "warm" | "cold" | "dim">();
        for (const [c, r, kind] of b.lit) {
          litMap.set(`${c},${r}`, kind);
        }

        for (let r = 0; r < b.rows; r++) {
          for (let c = 0; c < b.cols; c++) {
            const wx = bx + padX + Math.round(c * cellW) + 1;
            const wy = by + padY + Math.round(r * cellH) + 1;
            const ww = Math.max(2, Math.floor(cellW) - 2);
            const wh = Math.max(2, Math.floor(cellH) - 2);

            if (c === b.stairCol) {
              // Iconic narrow 1px frosted stairwell window
              ctx.fillStyle = r % 2 === 0 ? pal.stair : pal.darkWin;
              ctx.fillRect(wx + Math.floor(ww / 2), wy, 1, wh + 1);
              continue;
            }

            const key = `${c},${r}`;
            const tKey = `${bi}:${key}`;
            const kind =
              (activeTransient.has(tKey) ? transientKind.get(tKey) : undefined) ??
              litMap.get(key);

            ctx.fillStyle = kind ? pal[kind] : pal.darkWin;
            ctx.fillRect(wx, wy, ww, wh);
          }
        }
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(64, Math.floor(rect.width / PIXEL_SIZE));
      const nextH = Math.max(36, Math.floor(rect.height / PIXEL_SIZE));
      if (nextW === pw && nextH === ph && canvas.width === nextW && canvas.height === nextH) {
        return;
      }
      pw = nextW;
      ph = nextH;
      canvas.width = pw;
      canvas.height = ph;
      ctx.imageSmoothingEnabled = false;
      draw(currentFrame);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    if (!fxEnabled || reducedMotion) {
      draw(currentFrame);
      return () => observer.disconnect();
    }

    let rafId = 0;
    let lastTick = 0;
    const loop = (ts: number) => {
      if (ts - lastTick >= FRAME_INTERVAL_MS) {
        lastTick = ts;
        currentFrame += 1;
        draw(currentFrame);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    draw(currentFrame);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [themeMode, fxEnabled, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
      style={{ imageRendering: "pixelated" }}
    />
  );
};
