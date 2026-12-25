import React, { useEffect, useState } from "react";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { SnowDustCanvas } from "./SnowDustCanvas";

const INTRO_SEEN_KEY = "zato_blog_pv_intro_seen_v1";

/**
 * 2.4s 4-cut kinetic film reel splash inspired directly by Z.A.T.O.'s PV:
 * - Cut 0: Pure black Songti title card (PV 00:30 / 00:33)
 * - Cut 1: 3-Panel chromatic stipple triptych — Amber / Sage / Violet (PV 00:43 / 00:49)
 * - Cut 2: Warped magenta moire bands + bilingual subtitle (PV 00:47)
 * - Cut 3: Snowfall + RGB chromatic title card + film-gate slip (PV 00:56 + mm_extra1)
 */
export const PvIntroSplash: React.FC = () => {
  const { fxEnabled, introReplayNonce } = useBlog();
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState<0 | 1 | 2 | 3>(0);

  // Trigger once on first visit per tab session (if FX is on & not reduced motion)
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!fxEnabled || reduced) return;
    try {
      if (!sessionStorage.getItem(INTRO_SEEN_KEY)) {
        sessionStorage.setItem(INTRO_SEEN_KEY, "1");
        setPhase(0);
        setVisible(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Trigger on explicit manual replay button click
  useEffect(() => {
    if (introReplayNonce === 0) return;
    setPhase(0);
    setVisible(true);
  }, [introReplayNonce]);

  useEffect(() => {
    if (!visible) return;
    const t1 = window.setTimeout(() => setPhase(1), 580);
    const t2 = window.setTimeout(() => setPhase(2), 1160);
    const t3 = window.setTimeout(() => setPhase(3), 1720);
    const tEnd = window.setTimeout(() => setVisible(false), 2450);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        setVisible(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(tEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="presentation"
      onClick={() => setVisible(false)}
      className="fixed inset-0 z-[100] cursor-pointer overflow-hidden bg-black text-white select-none"
    >
      {/* Dual-edge ticking crimson PV telemetry */}
      <div className="zato-telemetry-vertical pointer-events-none absolute left-3 top-6 text-[#9e3232]">
        define pv_cut_0{phase + 1}: 0{phase + 2}122026 signal, 0{phase + 4}122026 memory
      </div>
      <div className="zato-telemetry-vertical pointer-events-none absolute right-3 bottom-6 text-[#9e3232]">
        Z.A.T.O. // {SITE_CONFIG.homeTitle} // FRAME_0{phase + 1}
      </div>

      {/* Cut 0: Asymmetric Kinghwa Songti black title card (PV 00:30 / 00:32) */}
      {phase === 0 && (
        <div className="flex h-full w-full items-center px-10 sm:px-24">
          <div className="font-zato-body space-y-2 text-3xl leading-snug tracking-widest text-white sm:text-5xl">
            <div>若已记录，</div>
            <div>那便尚未遗忘。</div>
          </div>
        </div>
      )}

      {/* Cut 1: Iconic PV 3-Panel Chromatic Triptych (PV 00:43 / 00:49) */}
      {phase === 1 && (
        <div className="grid h-full w-full grid-cols-3 gap-4 bg-black p-6 sm:gap-6 sm:p-12">
          <div className="zato-triptych-amber relative flex items-center justify-center overflow-hidden border border-[#2a2215]">
            <div className="zato-grain-mask zato-grain-live absolute inset-0 opacity-85" />
            <div className="relative z-10 h-20 w-px bg-black" />
            <div className="relative z-10 -ml-5 h-px w-10 bg-black" />
          </div>
          <div className="zato-triptych-sage relative flex items-center justify-center overflow-hidden border border-[#1d2614]">
            <div className="zato-grain-mask zato-grain-live absolute inset-0 opacity-85" />
            <div className="relative z-10 h-16 w-16 border border-black" />
          </div>
          <div className="zato-triptych-violet relative flex items-center justify-center overflow-hidden border border-[#26142b]">
            <div className="zato-grain-mask zato-grain-live absolute inset-0 opacity-85" />
            <div className="relative z-10 h-20 w-px bg-black" />
            <div className="relative z-10 -ml-5 h-px w-10 bg-black" />
          </div>
        </div>
      )}

      {/* Cut 2: PV 00:47 Warped Magenta Moire + Bilingual Subtitle */}
      {phase === 2 && (
        <div className="zato-moire-bands relative flex h-full w-full items-center justify-center px-6">
          <div className="border-y border-[#e4e4e4] bg-black px-8 py-5 text-center">
            <div className="font-zato-mono text-sm tracking-[0.18em] text-[#e4e4e4] sm:text-base">
              When I opened the archive I saw...
            </div>
            <div className="font-zato-body mt-2 text-xl tracking-[0.2em] text-white sm:text-2xl">
              当我打开记录之时……
            </div>
          </div>
        </div>
      )}

      {/* Cut 3: PV 00:56 Snowfall + Chromatic Wordmark + mm_extra1 film-gate bar */}
      {phase === 3 && (
        <div className="relative flex h-full w-full flex-col items-center justify-center bg-black px-6">
          <SnowDustCanvas themeMode="dark" enabled={true} density={56} />
          <div className="zato-splice-bar" />
          <div className="relative z-10 text-center">
            <div className="zato-wordmark zato-chroma text-4xl text-white sm:text-6xl">
              {SITE_CONFIG.homeTitle}
            </div>
            <div className="font-zato-mono mt-4 text-xs tracking-[0.28em] text-[#b8b8b8] sm:text-sm">
              {SITE_CONFIG.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Always-available crisp SKIP button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setVisible(false);
        }}
        className="font-zato-mono absolute right-5 bottom-5 z-20 cursor-pointer border border-[#666666] bg-black px-3 py-1 text-[11px] tracking-[0.14em] text-[#cccccc] hover:border-white hover:bg-white hover:text-black"
      >
        [ SKIP // 跳过 ]
      </button>
    </div>
  );
};
