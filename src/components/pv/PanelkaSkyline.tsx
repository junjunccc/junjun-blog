import React from "react";
import type { ThemeMode } from "../../types/blog";

interface PanelkaSkylineProps {
  themeMode: ThemeMode;
}

/**
 * Minimalist Post-Soviet / Eastern European brutalist Panelka (Khrushchevka)
 * winter apartment skyline silhouette with sparse sodium-vapor lit windows.
 * Crisp rectilinear geometry, zero blur, zero rounded corners.
 */
export const PanelkaSkyline: React.FC<PanelkaSkylineProps> = ({ themeMode }) => {
  const isLight = themeMode === "light";
  const blockFill = isLight ? "#dedad0" : "#0e1217";
  const blockStroke = isLight ? "#b7b2a6" : "#222933";
  const litWarm = isLight ? "#9c7021" : "#d9a75c";
  const litCold = isLight ? "#4b6987" : "#6d8fb0";
  const darkWin = isLight ? "#ccc8bd" : "#151a21";

  const buildings = [
    { x: 18, y: 82, w: 96, h: 138, cols: 4, rows: 7, lit: [[1, 2, litWarm], [3, 4, litCold], [0, 5, litWarm]] },
    { x: 122, y: 46, w: 136, h: 174, cols: 6, rows: 9, lit: [[2, 1, litWarm], [4, 3, litWarm], [1, 5, litCold], [5, 6, litWarm], [3, 7, litWarm]] },
    { x: 266, y: 98, w: 88, h: 122, cols: 4, rows: 6, lit: [[1, 1, litCold], [2, 3, litWarm]] },
    { x: 362, y: 64, w: 124, h: 156, cols: 5, rows: 8, lit: [[0, 2, litWarm], [3, 2, litWarm], [2, 5, litCold], [4, 6, litWarm]] },
    { x: 496, y: 34, w: 152, h: 186, cols: 7, rows: 10, lit: [[1, 2, litWarm], [5, 1, litCold], [3, 4, litWarm], [2, 6, litWarm], [6, 7, litWarm], [0, 8, litCold]] },
    { x: 656, y: 88, w: 110, h: 132, cols: 5, rows: 7, lit: [[2, 2, litWarm], [4, 4, litCold], [1, 5, litWarm]] },
    { x: 774, y: 56, w: 134, h: 164, cols: 6, rows: 8, lit: [[1, 1, litWarm], [4, 3, litWarm], [3, 6, litCold]] },
    { x: 916, y: 104, w: 84, h: 116, cols: 4, rows: 6, lit: [[1, 2, litWarm], [2, 4, litWarm]] },
  ] as const;

  return (
    <svg
      viewBox="0 0 1020 220"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
    >
      {/* Distant concrete power-line masts / antenna silhouettes */}
      <g stroke={blockStroke} strokeWidth="1" fill="none" opacity="0.65">
        <line x1="190" y1="16" x2="190" y2="46" />
        <line x1="181" y1="24" x2="199" y2="24" />
        <line x1="572" y1="8" x2="572" y2="34" />
        <line x1="560" y1="18" x2="584" y2="18" />
        <line x1="840" y1="28" x2="840" y2="56" />
        <path d="M 0 54 Q 260 72 572 18 T 1020 42" opacity="0.35" />
      </g>

      {/* Prefab Panelka apartment blocks */}
      {buildings.map((b, bi) => {
        const padX = 10;
        const padY = 12;
        const cellW = (b.w - padX * 2) / b.cols;
        const cellH = (b.h - padY * 2) / b.rows;
        const litMap = new Map<string, string>();
        for (const [c, r, col] of b.lit) {
          litMap.set(`${c},${r}`, col);
        }

        const windows = [];
        for (let r = 0; r < b.rows; r++) {
          for (let c = 0; c < b.cols; c++) {
            const fill = litMap.get(`${c},${r}`) || darkWin;
            const isLit = litMap.has(`${c},${r}`);
            windows.push(
              <rect
                key={`${r}-${c}`}
                x={b.x + padX + c * cellW + 3}
                y={b.y + padY + r * cellH + 3}
                width={Math.max(4, cellW - 7)}
                height={Math.max(3, cellH - 7)}
                fill={fill}
                opacity={isLit ? (isLight ? 0.72 : 0.85) : 0.75}
              />
            );
          }
        }

        return (
          <g key={bi}>
            <rect
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill={blockFill}
              stroke={blockStroke}
              strokeWidth="1"
            />
            {/* Roof parapet */}
            <rect
              x={b.x + 8}
              y={b.y - 5}
              width={b.w * 0.28}
              height={5}
              fill={blockFill}
              stroke={blockStroke}
              strokeWidth="1"
            />
            {windows}
          </g>
        );
      })}
    </svg>
  );
};
