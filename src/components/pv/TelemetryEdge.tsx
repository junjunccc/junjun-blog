import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";

const TELEMETRY_WORDS = [
  "archive",
  "signal",
  "memory",
  "index",
  "sector",
  "echo",
];

/**
 * Ticking vertical crimson telemetry code inspired by Z.A.T.O. PV 00:39-00:52
 * ("define face_happy: 02032000 despair, 03032000 distraction...").
 */
export const TelemetryEdge: React.FC = () => {
  const location = useLocation();
  const { fxEnabled } = useBlog();
  const [tick, setTick] = useState(2);

  useEffect(() => {
    if (!fxEnabled) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 99);
    }, 1800);
    return () => window.clearInterval(id);
  }, [fxEnabled]);

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const codeA = `${pad2((tick % 28) + 1)}122026`;
  const codeB = `${pad2(((tick + 3) % 28) + 1)}122026`;
  const codeC = `${pad2(((tick + 7) % 28) + 1)}122026`;
  const wordA = TELEMETRY_WORDS[tick % TELEMETRY_WORDS.length];
  const wordB = TELEMETRY_WORDS[(tick + 2) % TELEMETRY_WORDS.length];
  const wordC = TELEMETRY_WORDS[(tick + 4) % TELEMETRY_WORDS.length];

  const cleanRoute =
    location.pathname.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+|_+$/g, "") ||
    "index";

  return (
    <div
      aria-hidden="true"
      className="zato-telemetry-vertical pointer-events-none fixed right-2.5 top-8 hidden select-none text-[var(--z-telemetry)] xl:block"
    >
      <div className="leading-tight">
        define node_{cleanRoute}: {codeA} {wordA}, {codeB} {wordB}, {codeC}{" "}
        {wordC}
      </div>
    </div>
  );
};
