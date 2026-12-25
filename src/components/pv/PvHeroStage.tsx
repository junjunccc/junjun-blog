import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { SnowDustCanvas } from "./SnowDustCanvas";

interface PvHeroStageProps {
  sectionCount: number;
  publishedCount: number;
  draftCount: number;
}

/**
 * Z.A.T.O. PV Cinema Masthead for HomePage:
 * Combines snowfall dust, periodic discrete projector jitter, mm_extra1 film
 * frame border ticks, and the iconic PV 00:43/00:49 3-panel chromatic triptych
 * (Amber / Sage / Violet stippled strips).
 */
export const PvHeroStage: React.FC<PvHeroStageProps> = ({
  sectionCount,
  publishedCount,
  draftCount,
}) => {
  const { themeMode, fxEnabled, canWrite, replayPvIntro } = useBlog();
  const [pulseSlip, setPulseSlip] = useState(false);

  const triggerMicroSlip = () => {
    if (!fxEnabled) return;
    setPulseSlip(true);
    window.setTimeout(() => setPulseSlip(false), 220);
  };

  return (
    <section className="relative overflow-hidden border border-[var(--z-border)] bg-[var(--z-bg)]">
      {/* Top film-frame sprocket / telemetry bar (inspired by mm_extra1.png) */}
      <div className="font-zato-mono flex flex-wrap items-center justify-between gap-2 border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-2 text-[10px] tracking-[0.16em] text-[var(--z-ink-dim)]">
        <span>{SITE_CONFIG.tagline}</span>
        <div className="flex items-center gap-3">
          <span className="text-[var(--z-red)]">
            SECTORS: {String(sectionCount).padStart(2, "0")} // ENTRIES:{" "}
            {String(publishedCount).padStart(2, "0")}
            {canWrite && draftCount > 0 ? ` (+${draftCount} DRAFT)` : ""}
          </span>
          <button
            type="button"
            onClick={replayPvIntro}
            className="cursor-pointer border border-[var(--z-border-mid)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] tracking-[0.12em] text-[var(--z-ink)] hover:border-[var(--z-gold)] hover:text-[var(--z-gold)]"
          >
            ▶ 重播 PV
          </button>
        </div>
      </div>

      {/* Main Split Cinema Frame */}
      <div className="grid grid-cols-1 md:grid-cols-12">
        {/* Left/Center Snowfall + Wordmark Stage */}
        <div className="relative overflow-hidden px-6 py-9 sm:px-8 sm:py-11 md:col-span-8">
          <SnowDustCanvas
            themeMode={themeMode}
            enabled={fxEnabled}
            density={30}
          />

          {/* Micro film-gate flash bar on triptych click */}
          {pulseSlip && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-1/2 z-20 h-6 -translate-y-1/2 border-y border-[var(--z-border)] bg-black"
            />
          )}

          <div className="relative z-10">
            <div className="font-zato-mono mb-3 text-[11px] tracking-[0.2em] text-[var(--z-gold)]">
              // REEL 01 · {SITE_CONFIG.author}
            </div>

            <h1 className="zato-wordmark zato-chroma zato-chroma-jitter m-0 text-3xl text-[var(--z-ink-strong)] sm:text-4xl lg:text-[2.6rem]">
              {SITE_CONFIG.homeTitle}
            </h1>

            <p className="font-zato-body mt-4 mb-0 max-w-xl text-base leading-relaxed text-[var(--z-ink-body)]">
              {SITE_CONFIG.homeDescription}
            </p>

            {canWrite && (
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/admin/editor" className="zato-btn zato-btn-gold">
                  + 新建文章 / NEW ENTRY
                </Link>
                <Link to="/admin/sections" className="zato-btn">
                  栏目管理 / MANAGE SECTORS
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Right: PV 00:43 / 00:49 Iconic 3-Panel Stippled Triptych */}
        <div
          onClick={triggerMicroSlip}
          title="点击触发胶片跳帧效果"
          className="grid min-h-[132px] cursor-pointer grid-cols-3 gap-2 border-t border-[var(--z-border)] bg-black p-2.5 md:col-span-4 md:border-t-0 md:border-l"
        >
          {/* Panel 1: Warm Amber Stipple */}
          <div className="zato-triptych-amber group relative flex flex-col items-center justify-between overflow-hidden p-2">
            <div className="zato-grain-mask zato-grain-live pointer-events-none absolute inset-0 opacity-80" />
            <span className="font-zato-mono relative z-10 self-start text-[9px] font-bold tracking-widest opacity-80">
              01
            </span>
            <svg
              viewBox="0 0 40 40"
              className="relative z-10 h-9 w-9 transition-transform duration-75 group-hover:-translate-y-1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <line x1="20" y1="4" x2="20" y2="36" />
              <line x1="8" y1="20" x2="32" y2="20" />
              <rect x="14" y="14" width="12" height="12" />
            </svg>
            <span className="font-zato-mono relative z-10 text-[8px] tracking-widest opacity-75">
              AMBER
            </span>
          </div>

          {/* Panel 2: Acid-Sage Stipple */}
          <div className="zato-triptych-sage group relative flex flex-col items-center justify-between overflow-hidden p-2">
            <div className="zato-grain-mask zato-grain-live pointer-events-none absolute inset-0 opacity-80" />
            <span className="font-zato-mono relative z-10 self-start text-[9px] font-bold tracking-widest opacity-80">
              02
            </span>
            <svg
              viewBox="0 0 40 40"
              className="relative z-10 h-9 w-9 transition-transform duration-75 group-hover:translate-y-1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <circle cx="20" cy="20" r="12" />
              <circle cx="20" cy="20" r="5" />
              <line x1="20" y1="2" x2="20" y2="38" />
            </svg>
            <span className="font-zato-mono relative z-10 text-[8px] tracking-widest opacity-75">
              SAGE
            </span>
          </div>

          {/* Panel 3: Dusty Violet Stipple + Moire Strip */}
          <div className="zato-triptych-violet group relative flex flex-col items-center justify-between overflow-hidden p-2">
            <div className="zato-grain-mask zato-grain-live pointer-events-none absolute inset-0 opacity-80" />
            <span className="font-zato-mono relative z-10 self-start text-[9px] font-bold tracking-widest opacity-80">
              03
            </span>
            <svg
              viewBox="0 0 40 40"
              className="relative z-10 h-9 w-9 transition-transform duration-75 group-hover:-translate-y-1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <polyline points="4,26 12,14 20,24 28,10 36,22" />
              <line x1="4" y1="32" x2="36" y2="32" />
            </svg>
            <span className="font-zato-mono relative z-10 text-[8px] tracking-widest opacity-75">
              VIOLET
            </span>
          </div>
        </div>
      </div>

      {/* Bottom film credit strip (mm_extra1.png style) */}
      <div className="font-zato-mono flex items-center justify-between border-t border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-1.5 text-[10px] tracking-[0.18em] text-[var(--z-ink-muted)]">
        <span>{SITE_CONFIG.subtitle}</span>
        <span>{SITE_CONFIG.copyrightYear} // SIGNAL_OK</span>
      </div>
    </section>
  );
};
