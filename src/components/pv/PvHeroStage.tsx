import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { SnowDustCanvas } from "./SnowDustCanvas";
import { SignalWaveCanvas } from "./SignalWaveCanvas";
import { ArchiveTitle } from "./ArchiveTitle";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import {
  INITIAL_MORSE_INDEX,
  LOVE_MORSE_LIST,
  RADIO_FREQ_MHZ,
} from "./signalState";

interface PvHeroStageProps {
  sectionCount: number;
  publishedCount: number;
  draftCount: number;
  workCount: number;
  linkCount: number;
  onScrollToSectors?: () => void;
}

// Mount in the persistent shell so changing routes or reloading the feed can't replay it.
// Uses the exact same INITIAL_MORSE_INDEX as PvHeroStage so opening -> hero is one continuous signal.
export function HomeOpening() {
  const { pathname } = useLocation();
  const { fxEnabled, error } = useBlog();
  const reducedMotion = useReducedMotion();
  const eligible = pathname === "/" && fxEnabled && !reducedMotion && !error;
  const [signal, setSignal] = useState(() =>
    eligible ? LOVE_MORSE_LIST[INITIAL_MORSE_INDEX] : null
  );

  useEffect(() => {
    if (!signal) return;
    const finish = () => setSignal(null);
    if (!eligible) {
      finish();
      return;
    }

    // Never capture input or delay the action that dismissed the opening.
    const events = [
      "pointerdown",
      "wheel",
      "keydown",
      "touchstart",
      "scroll",
    ] as const;
    for (const event of events) {
      window.addEventListener(event, finish, { passive: true, capture: true });
    }
    // Also release the overlay if a browser extension disables CSS animations.
    const fallback = window.setTimeout(finish, 1600);
    return () => {
      window.clearTimeout(fallback);
      for (const event of events) window.removeEventListener(event, finish, true);
    };
  }, [signal, eligible]);

  if (!signal || !eligible) return null;

  return (
    <div
      className="home-opening"
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setSignal(null);
      }}
    >
      <div className="opening-negative" />
      <div className="opening-band">
        <div className="opening-meta">
          BLOK–10 // SIGNAL LOCK · {signal.lang} · FM {RADIO_FREQ_MHZ.slice(0, 8)}… MHz
        </div>
        <div className="opening-scope">
          <SignalWaveCanvas themeMode="dark" enabled />
        </div>
        <span>{signal.morse}</span>
      </div>
    </div>
  );
}

export const PvHeroStage: React.FC<PvHeroStageProps> = ({
  sectionCount,
  publishedCount,
  draftCount,
  workCount,
  linkCount,
  onScrollToSectors,
}) => {
  const { fxEnabled, canWrite } = useBlog();
  const reducedMotion = useReducedMotion();
  const [morseIdx, setMorseIdx] = useState(INITIAL_MORSE_INDEX);
  const [decoded, setDecoded] = useState(false);
  const [paused, setPaused] = useState(false);
  const morseScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (morseScrollRef.current) {
      morseScrollRef.current.scrollLeft = 0;
    }
  }, [morseIdx, decoded]);

  useEffect(() => {
    if (!fxEnabled || paused || reducedMotion) return;
    const id = window.setInterval(() => {
      setMorseIdx((i) => (i + 1) % LOVE_MORSE_LIST.length);
      setDecoded(false);
    }, 6500);
    return () => window.clearInterval(id);
  }, [fxEnabled, paused, reducedMotion]);

  const currentMorse = LOVE_MORSE_LIST[morseIdx];

  const handleNextLanguage = () => {
    setMorseIdx((i) => (i + 1) % LOVE_MORSE_LIST.length);
    setDecoded(false);
  };

  return (
    <section className="masthead" data-chapter="00">
      <div className="cinema-frame">
        <img
          className="cinema-still"
          src="./art/blok-04.svg"
          alt=""
          fetchPriority="high"
        />
        <SnowDustCanvas themeMode="dark" enabled={fxEnabled} density={38} />
        <div className="frame-copy">
          <div className="frame-index hero-cue hero-cue-1">
            <span className="record-mark" aria-hidden="true" />
            BLOK–10 <span>/</span> ARCHIVE
          </div>
          <ArchiveTitle />
          <p className="hero-cue hero-cue-2">{SITE_CONFIG.homeDescription}</p>
          <div className="frame-links hero-cue hero-cue-3">
            <Link to="/works">
              作品集 <span>WORKS / {workCount}</span>
            </Link>
            <Link to="/links">
              友链 <span>LINKS / {linkCount}</span>
            </Link>
            {canWrite && (
              <>
                <Link to="/admin/editor">+ 新建文章</Link>
                <Link to="/admin/works/editor">+ 新建作品</Link>
              </>
            )}
          </div>
        </div>
        <div className="frame-counter" title={SITE_CONFIG.tagline}>
          {String(sectionCount).padStart(2, "0")} SECTORS　/　
          {String(publishedCount).padStart(2, "0")} ENTRIES
          {canWrite && draftCount > 0 ? ` (+${draftCount})` : ""}
        </div>
      </div>

      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="radio-strip hero-cue hero-cue-4"
      >
        <div className="radio-row">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={handleNextLanguage}
              title="切换语言"
              className="radio-lang"
            >
              {currentMorse.lang} {morseIdx + 1}/{LOVE_MORSE_LIST.length} ↻
            </button>
            <div
              ref={morseScrollRef}
              className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                onClick={() => setDecoded((v) => !v)}
                title="点击解码 / 还原摩斯电码（窄屏可左右滑动查看完整电码）"
                className="radio-signal"
              >
                {decoded ? currentMorse.decoded : currentMorse.morse}
              </button>
            </div>
          </div>
          <div className="radio-tuner">
            <div className="radio-scope">
              <SignalWaveCanvas themeMode="dark" enabled={fxEnabled} />
            </div>
          </div>
        </div>
        <div className="radio-freq-line">FM　{RADIO_FREQ_MHZ} MHz</div>
      </div>

      {/* Physical signal lead-in bar connecting hero radio strip to 01 SECTORS spine */}
      <div className="signal-leadin">
        <span className="signal-leadin-stem" aria-hidden="true" />
        <button
          type="button"
          onClick={onScrollToSectors}
          className="signal-leadin-btn"
        >
          <span>↓ 01 // SELECT SECTOR · 沿信号轨浏览档案</span>
          <span className="signal-leadin-hint">SCROLL</span>
        </button>
      </div>
    </section>
  );
};
