import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  getActiveChapter,
  subscribeActiveChapter,
  type ActiveChapterInfo,
} from "./signalState";

function formatRouteTag(pathname: string): string {
  if (pathname === "/" || pathname === "") return "INDEX";
  if (pathname.startsWith("/s/")) {
    return `SECTOR_${decodeURIComponent(pathname.slice(3)).toUpperCase()}`;
  }
  if (pathname.startsWith("/p/")) return "ENTRY";
  if (pathname.startsWith("/works")) return "PORTFOLIO";
  if (pathname === "/links") return "LINKS";
  if (pathname.startsWith("/admin")) return "TERMINAL";
  return (
    pathname.replace(/[^a-zA-Z0-9_-]/g, "_").replace(/^_+|_+$/g, "").toUpperCase() ||
    "INDEX"
  );
}

/**
 * Scroll-linked vertical archive readout along the far-right viewport edge.
 * Reflects the visitor's real active chapter and scroll depth instead of random filler words.
 */
export const TelemetryEdge: React.FC = () => {
  const location = useLocation();
  const [frameNo, setFrameNo] = useState(1);
  const [chapter, setChapter] = useState<ActiveChapterInfo | null>(() =>
    getActiveChapter()
  );
  const [scrollPct, setScrollPct] = useState(0);

  useEffect(() => {
    setFrameNo((n) => (n >= 36 ? 1 : n + 1));
  }, [location.pathname]);

  useEffect(() => subscribeActiveChapter(setChapter), []);

  useEffect(() => {
    const updatePct = () => {
      const doc = document.documentElement;
      const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
      const nextPct =
        maxScroll <= 0 ? 0 : Math.min(100, Math.round((window.scrollY / maxScroll) * 100));
      setScrollPct((prev) => (prev === nextPct ? prev : nextPct));
    };

    updatePct();
    window.addEventListener("scroll", updatePct, { passive: true });
    window.addEventListener("resize", updatePct, { passive: true });
    return () => {
      window.removeEventListener("scroll", updatePct);
      window.removeEventListener("resize", updatePct);
    };
  }, [location.pathname]);

  const pad2 = (n: number) => String(n).padStart(2, "0");
  const pctStr = `${String(scrollPct).padStart(3, "0")}%`;
  const stageText =
    scrollPct >= 97
      ? "END_OF_REEL"
      : chapter
      ? `CH-${chapter.code} ${chapter.label}`
      : formatRouteTag(location.pathname);

  return (
    <div
      aria-hidden="true"
      className="zato-telemetry-vertical pointer-events-none fixed right-2.5 top-8 hidden select-none text-[var(--z-telemetry)] xl:block"
    >
      <div className="leading-tight">
        BLOK-10 // 35MM-{pad2(frameNo)}A · {stageText} · {pctStr}
      </div>
    </div>
  );
};
