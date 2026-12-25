import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";
import { useReducedMotion } from "../../hooks/useReducedMotion";

const TELEMETRY_WORDS = [
  "archive",
  "panelka",
  "signal",
  "winter",
  "concrete",
  "memory",
];

/**
 * Nocturnal Post-Soviet radio / 35mm frame vertical telemetry along the far right edge.
 */
export const TelemetryEdge: React.FC = () => {
  const location = useLocation();
  const { fxEnabled } = useBlog();
  const reducedMotion = useReducedMotion();
  const [tick, setTick] = useState(2);
  const [frameNo, setFrameNo] = useState(1);

  useEffect(() => {
    setFrameNo((n) => (n >= 36 ? 1 : n + 1));
  }, [location.pathname]);

  useEffect(() => {
    if (!fxEnabled || reducedMotion) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 99);
    }, 2200);
    return () => window.clearInterval(id);
  }, [fxEnabled, reducedMotion]);

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const codeA = `${pad2((tick % 28) + 1)}122026`;
  const codeB = `${pad2(((tick + 3) % 28) + 1)}122026`;
  const wordA = TELEMETRY_WORDS[tick % TELEMETRY_WORDS.length];
  const wordB = TELEMETRY_WORDS[(tick + 2) % TELEMETRY_WORDS.length];

  const cleanRoute =
    location.pathname.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+|_+$/g, "") ||
    "index";

  return (
    <div
      aria-hidden="true"
      className="zato-telemetry-vertical pointer-events-none fixed right-2.5 top-8 hidden select-none text-[var(--z-telemetry)] xl:block"
    >
      <div className="leading-tight">
        BLOK-04 // 35MM-{pad2(frameNo)}A · {cleanRoute}: {codeA} {wordA} · {codeB} {wordB}
      </div>
    </div>
  );
};
