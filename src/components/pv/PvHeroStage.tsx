import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { SnowDustCanvas } from "./SnowDustCanvas";
import { SignalWaveCanvas } from "./SignalWaveCanvas";
import { PanelkaSkyline } from "./PanelkaSkyline";

interface PvHeroStageProps {
  sectionCount: number;
  publishedCount: number;
  draftCount: number;
  workCount: number;
  linkCount: number;
}

interface MorseEntry {
  lang: string;
  morse: string;
  decoded: string;
}

/**
 * Multilingual "I love you" Morse code transmissions:
 * Verified ITU International & Russian (GOST) Morse code.
 */
const LOVE_MORSE_LIST: MorseEntry[] = [
  {
    lang: "EN",
    morse: ".. / .-.. --- ...- . / -.-- --- ..-",
    decoded: "I LOVE YOU",
  },
  {
    lang: "RU",
    morse: ".-.- / .-.. ..-- -... .-.. ..-- / - . -... .-.-",
    decoded: "Я ЛЮБЛЮ ТЕБЯ",
  },
  {
    lang: "ZH",
    morse: ".-- --- / .- .. / -. ..",
    decoded: "我爱你 · WO AI NI",
  },
  {
    lang: "JA",
    morse: ".- .. ... .... .. - . .-. ..-",
    decoded: "愛してる · AISHITERU",
  },
  {
    lang: "FR",
    morse: ".--- . / - .- .. -- .",
    decoded: "JE T'AIME",
  },
  {
    lang: "DE",
    morse: ".. -.-. .... / .-.. .. . -... . / -.. .. -.-. ....",
    decoded: "ICH LIEBE DICH",
  },
  {
    lang: "PL",
    morse: "-.- --- -.-. .... .- -- / -.-. .. .",
    decoded: "KOCHAM CIĘ",
  },
  {
    lang: "ES",
    morse: "- . / .- -- ---",
    decoded: "TE AMO",
  },
];

/**
 * Eastern European / Post-Soviet Doomer winter cinema masthead:
 * Concrete Panelka apartment skyline + sparse sodium-lamp windows + drifting
 * snow + flowing oscilloscope signal wave + multilingual Morse transmission bar.
 */
export const PvHeroStage: React.FC<PvHeroStageProps> = ({
  sectionCount,
  publishedCount,
  draftCount,
  workCount,
  linkCount,
}) => {
  const { themeMode, fxEnabled, canWrite } = useBlog();
  const [morseIdx, setMorseIdx] = useState(0);
  const [decoded, setDecoded] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!fxEnabled || paused) return;
    const id = window.setInterval(() => {
      setMorseIdx((i) => (i + 1) % LOVE_MORSE_LIST.length);
      setDecoded(false);
    }, 6500);
    return () => window.clearInterval(id);
  }, [fxEnabled, paused]);

  const currentMorse = LOVE_MORSE_LIST[morseIdx];

  const handleNextLanguage = () => {
    setMorseIdx((i) => (i + 1) % LOVE_MORSE_LIST.length);
    setDecoded(false);
  };

  return (
    <section className="relative overflow-hidden border border-[var(--z-border)] bg-[var(--z-bg)]">
      {/* Top architectural coordinate bar */}
      <div className="font-zato-mono flex flex-wrap items-center justify-between gap-2 border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-2 text-[10px] tracking-[0.16em] text-[var(--z-ink-dim)]">
        <span>{SITE_CONFIG.tagline}</span>
        <span className="text-[var(--z-red)]">
          SECTORS: {String(sectionCount).padStart(2, "0")} // ENTRIES:{" "}
          {String(publishedCount).padStart(2, "0")}
          {canWrite && draftCount > 0 ? ` (+${draftCount})` : ""} // WORKS:{" "}
          {String(workCount).padStart(2, "0")} // LINKS:{" "}
          {String(linkCount).padStart(2, "0")}
        </span>
      </div>

      {/* Main Post-Soviet Winter Panelka Cinema Stage */}
      <div className="doomer-concrete-grid relative overflow-hidden px-6 py-10 sm:px-9 sm:py-12">
        <PanelkaSkyline themeMode={themeMode} fxEnabled={fxEnabled} />
        <SignalWaveCanvas themeMode={themeMode} enabled={fxEnabled} />
        <SnowDustCanvas
          themeMode={themeMode}
          enabled={fxEnabled}
          density={32}
        />

        {/* Subtle solid-edge contrast mask behind typography (no blur) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              themeMode === "light"
                ? "linear-gradient(90deg, rgba(239,237,231,0.9) 0%, rgba(239,237,231,0.68) 52%, rgba(239,237,231,0.12) 100%)"
                : "linear-gradient(90deg, rgba(9,11,13,0.9) 0%, rgba(9,11,13,0.68) 52%, rgba(9,11,13,0.14) 100%)",
          }}
        />

        <div className="relative z-10 max-w-2xl">
          <div className="font-zato-mono mb-3 flex flex-wrap items-center gap-3 text-[11px] tracking-[0.2em] text-[var(--z-gold)]">
            <span>// BLOK-04 · {SITE_CONFIG.author}</span>
            <span className="text-[var(--z-ink-muted)]">TEMP -04°C · OVERCAST</span>
          </div>

          <h1 className="zato-wordmark zato-chroma m-0 text-3xl text-[var(--z-ink-strong)] sm:text-4xl lg:text-[2.75rem]">
            {SITE_CONFIG.homeTitle}
          </h1>

          <p className="font-zato-body mt-4 mb-0 text-base leading-relaxed text-[var(--z-ink-body)]">
            {SITE_CONFIG.homeDescription}
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link to="/works" className="zato-btn">
              作品集 / WORKS ({workCount})
            </Link>
            <Link to="/links" className="zato-btn">
              友链 / LINKS ({linkCount})
            </Link>
            {canWrite && (
              <>
                <Link to="/admin/editor" className="zato-btn zato-btn-gold">
                  + 新建文章
                </Link>
                <Link to="/admin/works/editor" className="zato-btn">
                  + 新建作品
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom multilingual Morse code transmission strip */}
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="font-zato-mono flex flex-wrap items-center justify-between gap-2 border-t border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-1.5 text-[10px] tracking-[0.14em] text-[var(--z-ink-muted)]"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNextLanguage}
            title="切换语言"
            className="cursor-pointer border border-[var(--z-border-dim)] bg-[var(--z-bg)] px-1.5 py-0.5 text-[9px] text-[var(--z-gold)] hover:border-[var(--z-gold)]"
          >
            {currentMorse.lang} {morseIdx + 1}/{LOVE_MORSE_LIST.length} ↻
          </button>
          <button
            type="button"
            onClick={() => setDecoded((v) => !v)}
            title="点击解码 / 还原摩斯电码"
            className="cursor-pointer border-0 bg-transparent p-0 text-left font-inherit tracking-[0.16em] text-[var(--z-ink-dim)] hover:text-[var(--z-gold)]"
          >
            {decoded ? currentMorse.decoded : currentMorse.morse}
          </button>
        </div>
        <span className="shrink-0">
          FREQ 104.2 // {SITE_CONFIG.copyrightYear} // SIGNAL_OK
        </span>
      </div>
    </section>
  );
};
